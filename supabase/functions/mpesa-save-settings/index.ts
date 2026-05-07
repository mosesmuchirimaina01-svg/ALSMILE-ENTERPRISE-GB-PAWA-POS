import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Simple encryption using AES-GCM (for production, use a proper secrets manager)
async function encryptCredential(plaintext: string, encryptionKey: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(plaintext);
  
  // Derive key from encryption key
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(encryptionKey.padEnd(32, '0').slice(0, 32)),
    { name: "AES-GCM" },
    false,
    ["encrypt"]
  );
  
  // Generate random IV
  const iv = crypto.getRandomValues(new Uint8Array(12));
  
  // Encrypt
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    keyMaterial,
    data
  );
  
  // Combine IV and encrypted data
  const combined = new Uint8Array(iv.length + encrypted.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(encrypted), iv.length);
  
  // Return as base64
  return btoa(String.fromCharCode(...combined));
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const encryptionKey = Deno.env.get('MPESA_ENCRYPTION_KEY') || supabaseServiceKey.slice(0, 32);
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify user is authenticated and is admin
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify user is admin for this company
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, company_id')
      .eq('user_id', user.id)
      .single();

    if (!profile || !['admin', 'super_admin'].includes(profile.role)) {
      return new Response(
        JSON.stringify({ success: false, error: 'Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json();
    const {
      company_id,
      business_shortcode,
      consumer_key,
      consumer_secret,
      passkey,
      environment,
      is_enabled,
      callback_url,
    } = body;

    // Validate company access
    if (profile.role !== 'super_admin' && profile.company_id !== company_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'Access denied to this company' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if settings exist
    const { data: existing } = await supabase
      .from('company_mpesa_settings')
      .select('id')
      .eq('company_id', company_id)
      .single();

    // Prepare update/insert data
    const settingsData: Record<string, any> = {
      company_id,
      business_shortcode,
      environment,
      is_enabled,
      callback_url,
      updated_at: new Date().toISOString(),
    };

    // Only encrypt and store if new credentials provided
    if (consumer_key) {
      settingsData.consumer_key_encrypted = await encryptCredential(consumer_key, encryptionKey);
    }
    if (consumer_secret) {
      settingsData.consumer_secret_encrypted = await encryptCredential(consumer_secret, encryptionKey);
    }
    if (passkey) {
      settingsData.passkey_encrypted = await encryptCredential(passkey, encryptionKey);
    }

    let result;
    if (existing) {
      // Update
      const { error } = await supabase
        .from('company_mpesa_settings')
        .update(settingsData)
        .eq('id', existing.id);
      
      if (error) throw error;
      result = { updated: true };
    } else {
      // Insert - require all credentials for new entry
      if (!consumer_key || !consumer_secret || !passkey) {
        return new Response(
          JSON.stringify({ success: false, error: 'All credentials required for new configuration' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { error } = await supabase
        .from('company_mpesa_settings')
        .insert(settingsData);
      
      if (error) throw error;
      result = { created: true };
    }

    // Log the action
    await supabase.from('audit_logs').insert({
      company_id,
      user_id: user.id,
      action: existing ? 'update' : 'create',
      entity_type: 'mpesa_settings',
      entity_id: company_id,
      new_values: {
        business_shortcode,
        environment,
        is_enabled,
        credentials_updated: !!(consumer_key || consumer_secret || passkey)
      }
    });

    console.log(`M-Pesa settings ${existing ? 'updated' : 'created'} for company ${company_id}`);

    return new Response(
      JSON.stringify({ success: true, ...result }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error saving M-Pesa settings:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || 'Failed to save settings' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
