import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { Resend } from "https://esm.sh/resend@2.0.0";
import { getTemplate } from "./industryTemplates.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface CompanyData {
  name: string;
  contact_person: string;
  email: string;
  phone: string;
  address?: string;
  subscription_type: 'basic' | 'premium' | 'enterprise';
  subscription_months: number;
  business_type?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    const { company }: { company: CompanyData } = await req.json();
    
    console.log('Creating company:', company.name);
    
    // Calculate expiry date
    const expiryDate = new Date();
    expiryDate.setMonth(expiryDate.getMonth() + company.subscription_months);
    
    // Generate database schema name
    const schemaName = company.name.toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '') + '_db';
    
    // Generate username from company name
    const username = company.name.toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .substring(0, 20);
    
    // Generate secure temporary password
    const tempPassword = `@${company.name.charAt(0).toUpperCase()}${Math.random().toString(36).slice(-6)}${new Date().getFullYear()}`;
    
    // Create company record first
    const { data: companyData, error: companyError } = await supabase
      .from('companies')
      .insert({
        name: company.name,
        contact_person: company.contact_person,
        email: company.email,
        phone: company.phone,
        address: company.address,
        subscription_type: company.subscription_type,
        business_type: company.business_type || null,
        expiry_date: expiryDate.toISOString().split('T')[0],
        status: 'active',
        database_name: schemaName,
        schema_name: schemaName,
        admin_email: company.email,
        admin_temp_password: tempPassword,
      })
      .select()
      .single();

    if (companyError) {
      console.error('Error creating company:', companyError);
      throw new Error(`Failed to create company: ${companyError.message}`);
    }

    console.log('Company created:', companyData.id);

    // Check if user already exists
    const { data: existingUsers } = await supabase.auth.admin.listUsers();
    const existingUser = existingUsers?.users?.find(u => u.email === company.email);
    
    let authUser;
    
    if (existingUser) {
      console.log('User already exists:', existingUser.id);
      authUser = existingUser;
      
      // Update existing profile with new company
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          company_id: companyData.id,
          company_schema: schemaName,
          role: 'admin',
          is_active: true,
        })
        .eq('user_id', existingUser.id);
        
      if (updateError) {
        console.error('Error updating profile:', updateError);
      }
    } else {
      // Create admin user - the trigger will handle profile creation
      const { data: newAuthData, error: authError } = await supabase.auth.admin.createUser({
        email: company.email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: {
          full_name: company.contact_person,
          username: username,
          phone_number: company.phone,
          company_id: companyData.id,
          role: 'admin'
        }
      });

      if (authError) {
        console.error('Error creating admin user:', authError);
        // Cleanup: delete the company if user creation fails
        await supabase.from('companies').delete().eq('id', companyData.id);
        throw new Error(`Failed to create admin user: ${authError.message}`);
      }

      authUser = newAuthData.user;
      console.log('Admin user created:', authUser.id);

      // Wait a moment for the trigger to complete
      await new Promise(resolve => setTimeout(resolve, 500));

      // Update profile with company info (trigger may have created it)
      const { error: profileUpdateError } = await supabase
        .from('profiles')
        .update({
          company_id: companyData.id,
          company_schema: schemaName,
        })
        .eq('user_id', authUser.id);

      if (profileUpdateError) {
        console.log('Profile update note:', profileUpdateError.message);
      }
    }

    // Create admin role
    const { error: roleError } = await supabase
      .from('user_roles')
      .upsert({
        user_id: authUser.id,
        role: 'admin',
      }, { onConflict: 'user_id,role' });

    if (roleError) {
      console.error('Error creating role:', roleError);
    }

    // Create company settings
    const { error: settingsError } = await supabase
      .from('company_settings')
      .insert({
        company_id: companyData.id,
        settings: {
          modules: {
            backoffice: true,
            inventory: true,
            adjustments: true,
            orders: true,
            supplier: true,
            priceChange: true,
            stockMovement: true,
            addStock: true,
            reports: true,
            users: true,
            analytics: true
          }
        }
      });

    if (settingsError) {
      console.error('Error creating company settings:', settingsError);
    }

    // Seed industry-based catalogue (categories + products with quantity 0)
    try {
      const tpl = getTemplate(company.business_type);
      if (tpl) {
        const categoryRows = tpl.categories.map((name) => ({
          name,
          description: `${company.business_type} category`,
          company_id: companyData.id,
          is_active: true,
        }));
        const { data: insertedCats, error: catErr } = await supabase
          .from('categories')
          .insert(categoryRows)
          .select('id, name');
        if (catErr) console.error('Category seed error:', catErr);
        const catMap = new Map<string, string>();
        (insertedCats || []).forEach((c: any) => catMap.set(c.name, c.id));

        const productRows = tpl.products.map((p) => ({
          code: p.code,
          name: p.name,
          price: p.price,
          wholesale_price: p.wholesale_price ?? null,
          cost_price: 0,
          stock_quantity: 0,
          min_stock_level: 0,
          barcode: p.code,
          category_id: catMap.get(p.category) || null,
          company_id: companyData.id,
          is_active: true,
          blocked_from_selling: false,
        }));
        const { error: prodErr } = await supabase.from('products').insert(productRows);
        if (prodErr) console.error('Product seed error:', prodErr);
        else console.log(`Seeded ${productRows.length} ${company.business_type} products`);
      }
    } catch (seedErr) {
      console.error('Industry template seeding failed:', seedErr);
    }

    // Send welcome email with login credentials
    try {
      const resend = new Resend(Deno.env.get('RESEND_API_KEY'));
      const appUrl = Deno.env.get('APP_URL') || 'https://gb-pawa-pos.lovable.app';

      await resend.emails.send({
        from: 'GB PAWA POS <onboarding@resend.dev>',
        to: [company.email],
        subject: 'Welcome to GB PAWA POS - Your Account is Ready!',
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: linear-gradient(135deg, #4F46E5, #7C3AED); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
              .content { background: #f0f4ff; padding: 30px; border-radius: 0 0 10px 10px; }
              .welcome-box { background: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
              .credentials-box { background: white; padding: 25px; border-radius: 8px; border-left: 4px solid #4F46E5; }
              .credentials-table { width: 100%; border-collapse: collapse; }
              .credentials-table td { padding: 12px 0; border-bottom: 1px solid #eee; }
              .credentials-table td:first-child { font-weight: bold; color: #666; width: 120px; }
              .credentials-table td:last-child { color: #333; }
              .btn { display: inline-block; padding: 14px 30px; background: #4F46E5; color: white; text-decoration: none; border-radius: 8px; font-weight: bold; margin-top: 20px; }
              .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
              .important { background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 8px; margin-top: 20px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1 style="margin: 0; font-size: 28px;">🎉 Account Created!</h1>
                <p style="margin: 10px 0 0; opacity: 0.9;">Welcome to GB PAWA POS System</p>
              </div>
              
              <div class="content">
                <div class="welcome-box">
                  <h2 style="margin-top: 0; color: #4F46E5;">Hello ${company.contact_person},</h2>
                  <p>Thank you for signing up! Your account is ready to use. Below are your login details and next steps to get started.</p>
                </div>
                
                <h3 style="color: #333; margin-bottom: 15px;">📋 Your Login Details</h3>
                <div class="credentials-box">
                  <table class="credentials-table">
                    <tr>
                      <td>Company:</td>
                      <td><strong>${company.name}</strong></td>
                    </tr>
                    <tr>
                      <td>Email:</td>
                      <td>${company.email}</td>
                    </tr>
                    <tr>
                      <td>Username:</td>
                      <td><strong>${username}</strong></td>
                    </tr>
                    <tr>
                      <td>Password:</td>
                      <td><strong style="font-family: monospace; background: #f5f5f5; padding: 4px 8px; border-radius: 4px;">${tempPassword}</strong></td>
                    </tr>
                    <tr>
                      <td>Subscription:</td>
                      <td>${company.subscription_type.charAt(0).toUpperCase() + company.subscription_type.slice(1)}</td>
                    </tr>
                    <tr>
                      <td>Expiry Date:</td>
                      <td>${expiryDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</td>
                    </tr>
                  </table>
                </div>
                
                <div class="important">
                  <strong>⚠️ Important:</strong> Please change your password immediately after your first login for security purposes.
                </div>
                
                <div style="text-align: center;">
                  <a href="${appUrl}" class="btn">Login to Your Account →</a>
                </div>
                
                <h3 style="color: #333; margin-top: 30px;">🚀 Next Steps</h3>
                <ol style="padding-left: 20px;">
                  <li>Login using the credentials above</li>
                  <li>Change your temporary password</li>
                  <li>Set up your products and categories</li>
                  <li>Add your staff members</li>
                  <li>Start making sales!</li>
                </ol>
              </div>
              
              <div class="footer">
                <p>Need help? Contact our support team.</p>
                <p style="color: #999;">© ${new Date().getFullYear()} GB PAWA POS System. All rights reserved.</p>
              </div>
            </div>
          </body>
          </html>
        `,
      });
      
      console.log('Welcome email sent to:', company.email);
    } catch (emailError) {
      console.error('Error sending email:', emailError);
    }

    return new Response(
      JSON.stringify({
        success: true,
        company_id: companyData.id,
        schema_name: schemaName,
        admin_email: company.email,
        username: username,
        expiry_date: expiryDate.toISOString().split('T')[0],
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
    
  } catch (error: unknown) {
    console.error('Error in create-company function:', error);
    
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create company'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});