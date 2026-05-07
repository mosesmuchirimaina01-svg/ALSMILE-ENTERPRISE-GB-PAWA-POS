import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    const body = await req.json();
    const username = body.username || 'supa';
    const password = body.password || 'supa2813';
    const forceRecreate = body.forceRecreate || false;
    
    console.log('Creating super_admin user:', username);

    if (!username || !password) {
      throw new Error('Username and password are required');
    }

    // Check if super_admin already exists
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id, user_id')
      .eq('username', username)
      .eq('role', 'super_admin')
      .maybeSingle();

    if (existingProfile && !forceRecreate) {
      // Update password for existing user
      const { error: updateError } = await supabase.auth.admin.updateUserById(
        existingProfile.user_id,
        { password: password }
      );
      
      if (updateError) {
        console.error('Error updating password:', updateError);
        throw new Error(`Failed to update password: ${updateError.message}`);
      }
      
      console.log('Super admin password updated successfully');
      
      return new Response(
        JSON.stringify({
          success: true,
          user_id: existingProfile.user_id,
          message: 'Super admin password updated successfully.'
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      );
    }
    
    if (existingProfile && forceRecreate) {
      // Delete existing user to recreate
      await supabase.auth.admin.deleteUser(existingProfile.user_id);
      await supabase.from('profiles').delete().eq('id', existingProfile.id);
      console.log('Deleted existing super admin for recreation');
    }

    // Generate internal email for auth (super_admin not tied to company)
    const internalEmail = `${username}@superadmin.gbpawa.pos`;

    // Create auth user
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: internalEmail,
      password: password,
      email_confirm: true,
      user_metadata: {
        full_name: 'Super Administrator',
        username: username,
        role: 'super_admin'
      }
    });

    if (authError) {
      console.error('Error creating auth user:', authError);
      throw new Error(`Failed to create user: ${authError.message}`);
    }

    if (!authData.user) {
      throw new Error('User creation failed - no user returned');
    }

    console.log('Auth user created:', authData.user.id);

    // Wait for trigger to potentially create profile
    await new Promise(resolve => setTimeout(resolve, 500));

    // Check if profile exists (trigger may have created it)
    const { data: triggerProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', authData.user.id)
      .maybeSingle();

    if (triggerProfile) {
      // Update existing profile to super_admin without company_id
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          role: 'super_admin',
          company_id: null,
          company_schema: null,
        })
        .eq('user_id', authData.user.id);

      if (updateError) {
        console.error('Error updating profile:', updateError);
      }
    } else {
      // Create profile manually - NO company_id for super_admin
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({
          user_id: authData.user.id,
          username: username,
          full_name: 'Super Administrator',
          role: 'super_admin',
          company_id: null,
          company_schema: null,
          is_active: true,
        });

      if (profileError) {
        console.error('Error creating profile:', profileError);
      }
    }

    // Create user role in user_roles table
    const { error: roleError } = await supabase
      .from('user_roles')
      .insert({
        user_id: authData.user.id,
        role: 'super_admin'
      });

    if (roleError) {
      console.error('Error creating role:', roleError);
    }

    // Grant all permissions
    const allPermissions = [
      'can_create_sales',
      'can_cancel_receipts',
      'can_approve_orders',
      'can_access_backoffice',
      'can_add_stock',
      'can_edit_prices',
      'can_view_reports',
      'can_manage_users',
      'can_manage_companies',
      'full_access'
    ];

    const permissionsToInsert = allPermissions.map(key => ({
      user_id: authData.user.id,
      permission_key: key,
      enabled: true
    }));

    const { error: permError } = await supabase
      .from('user_permissions')
      .insert(permissionsToInsert);

    if (permError) {
      console.error('Error creating permissions:', permError);
    }

    console.log('Super admin created successfully:', username);

    return new Response(
      JSON.stringify({
        success: true,
        user_id: authData.user.id,
        message: 'Super admin created successfully. This user can access any company.'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
    
  } catch (error: unknown) {
    console.error('Error in create-super-admin function:', error);
    
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create super admin'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});
