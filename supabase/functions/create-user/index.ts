import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface CreateUserRequest {
  password: string;
  username: string;
  full_name: string;
  role: 'super_admin' | 'admin' | 'manager' | 'supervisor' | 'cashier';
  company_id: string;
  phone_number?: string;
  id_number?: string;
  fingerprint?: string;
  permissions?: string[];
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    const userData: CreateUserRequest = await req.json();
    
    console.log('Creating user:', userData.username, 'Role:', userData.role);

    // Validate required fields - email is no longer required
    if (!userData.password || !userData.username || !userData.full_name || !userData.role || !userData.company_id) {
      throw new Error('Missing required fields: password, username, full_name, role, and company_id are required');
    }

    // Get company info
    const { data: companyData, error: companyError } = await supabase
      .from('companies')
      .select('name, schema_name')
      .eq('id', userData.company_id)
      .single();

    if (companyError) {
      console.error('Error fetching company:', companyError);
      throw new Error('Company not found');
    }

    // Check if username already exists in this company
    const { data: existingUser } = await supabase
      .from('profiles')
      .select('id')
      .eq('company_id', userData.company_id)
      .eq('username', userData.username)
      .maybeSingle();

    if (existingUser) {
      throw new Error('Username already exists in this company');
    }

    // Generate a unique email for Supabase auth (internal use only)
    const internalEmail = `${userData.username}_${userData.company_id.slice(0, 8)}@internal.gbpawa.pos`;

    // Create auth user with admin API (bypasses trigger issues)
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: internalEmail,
      password: userData.password,
      email_confirm: true,
      user_metadata: {
        full_name: userData.full_name,
        username: userData.username,
        phone_number: userData.phone_number,
        id_number: userData.id_number,
        company_id: userData.company_id,
        role: userData.role,
        fingerprint: userData.fingerprint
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
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', authData.user.id)
      .maybeSingle();

    if (existingProfile) {
      // Update existing profile
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          company_id: userData.company_id,
          company_schema: companyData.schema_name,
          phone_number: userData.phone_number,
          id_number: userData.id_number,
          fingerprint: userData.fingerprint,
        })
        .eq('user_id', authData.user.id);

      if (updateError) {
        console.error('Error updating profile:', updateError);
      }
    } else {
      // Create profile manually
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({
          user_id: authData.user.id,
          username: userData.username,
          full_name: userData.full_name,
          role: userData.role,
          company_id: userData.company_id,
          company_schema: companyData.schema_name,
          phone_number: userData.phone_number,
          id_number: userData.id_number,
          fingerprint: userData.fingerprint,
          is_active: true,
        });

      if (profileError) {
        console.error('Error creating profile:', profileError);
        // Don't throw - user was created successfully
      }
    }

    // Create user role
    const { error: roleError } = await supabase
      .from('user_roles')
      .insert({
        user_id: authData.user.id,
        role: userData.role
      });

    if (roleError) {
      console.error('Error creating role:', roleError);
    }

    // Create permissions if provided
    if (userData.permissions && userData.permissions.length > 0) {
      const permissionsToInsert = userData.permissions.map(key => ({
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
    }

    console.log('User created successfully:', userData.username);

    return new Response(
      JSON.stringify({
        success: true,
        user_id: authData.user.id,
        message: 'User created successfully'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
    
  } catch (error: unknown) {
    console.error('Error in create-user function:', error);
    
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create user'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});
