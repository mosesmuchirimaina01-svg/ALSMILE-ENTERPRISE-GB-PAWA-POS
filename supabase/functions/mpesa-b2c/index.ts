import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function decryptCredential(ciphertext: string, encryptionKey: string): Promise<string> {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const combined = Uint8Array.from(atob(ciphertext), c => c.charCodeAt(0));
  const iv = combined.slice(0, 12);
  const encrypted = combined.slice(12);
  const keyMaterial = await crypto.subtle.importKey(
    "raw", encoder.encode(encryptionKey.padEnd(32, '0').slice(0, 32)),
    { name: "AES-GCM" }, false, ["decrypt"]
  );
  const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, keyMaterial, encrypted);
  return decoder.decode(decrypted);
}

async function getAccessToken(consumerKey: string, consumerSecret: string, environment: string): Promise<string> {
  const baseUrl = environment === 'live' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
  const auth = btoa(`${consumerKey}:${consumerSecret}`);
  const response = await fetch(`${baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
    method: 'GET',
    headers: { 'Authorization': `Basic ${auth}` },
  });
  if (!response.ok) throw new Error('Failed to get access token');
  const data = await response.json();
  return data.access_token;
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

    // Auth check
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const { data: profile } = await supabase.from('profiles').select('id, company_id').eq('user_id', user.id).single();
    if (!profile?.company_id) {
      return new Response(JSON.stringify({ success: false, error: 'No company associated' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const body = await req.json();
    const { phone_number, amount, reason, reference_number, reference_id } = body;

    if (!phone_number || !amount) {
      return new Response(JSON.stringify({ success: false, error: 'Phone and amount required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Format phone
    let formattedPhone = phone_number.replace(/\D/g, '');
    if (formattedPhone.startsWith('0')) formattedPhone = '254' + formattedPhone.slice(1);
    else if (!formattedPhone.startsWith('254')) formattedPhone = '254' + formattedPhone;

    // Get M-Pesa settings
    const { data: mpesaSettings, error: settingsError } = await supabase
      .from('company_mpesa_settings').select('*').eq('company_id', profile.company_id).single();

    if (settingsError || !mpesaSettings || !mpesaSettings.is_enabled) {
      return new Response(JSON.stringify({ success: false, error: 'M-Pesa not configured or disabled' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const consumerKey = await decryptCredential(mpesaSettings.consumer_key_encrypted, encryptionKey);
    const consumerSecret = await decryptCredential(mpesaSettings.consumer_secret_encrypted, encryptionKey);
    const accessToken = await getAccessToken(consumerKey, consumerSecret, mpesaSettings.environment);

    const baseUrl = mpesaSettings.environment === 'live' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';

    // B2C requires SecurityCredential - for sandbox use test credential
    const b2cPayload = {
      InitiatorName: 'testapi',
      SecurityCredential: Deno.env.get('MPESA_B2C_SECURITY_CREDENTIAL') || 'Safaricom999!*!',
      CommandID: reason === 'refund' ? 'BusinessPayment' : 'SalaryPayment',
      Amount: Math.round(amount),
      PartyA: mpesaSettings.business_shortcode,
      PartyB: formattedPhone,
      Remarks: reason || 'B2C Payment',
      QueueTimeOutURL: `${supabaseUrl}/functions/v1/mpesa-callback`,
      ResultURL: `${supabaseUrl}/functions/v1/mpesa-callback`,
      Occasion: reference_number || 'B2C',
    };

    console.log('Sending B2C:', { ...b2cPayload, SecurityCredential: '***' });

    const b2cResponse = await fetch(`${baseUrl}/mpesa/b2c/v3/paymentrequest`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(b2cPayload),
    });

    const b2cResult = await b2cResponse.json();
    console.log('B2C Response:', b2cResult);

    if (b2cResult.ResponseCode !== '0' && b2cResult.ResponseCode !== 0) {
      throw new Error(b2cResult.ResponseDescription || b2cResult.errorMessage || 'B2C request failed');
    }

    // Log transaction
    await supabase.from('mpesa_transactions').insert({
      company_id: profile.company_id,
      merchant_request_id: b2cResult.ConversationID || b2cResult.OriginatorConversationID,
      checkout_request_id: b2cResult.OriginatorConversationID || '',
      reference_number: reference_number || 'B2C',
      reference_type: 'b2c',
      reference_id,
      phone_number: formattedPhone,
      amount: -Math.round(amount), // Negative = outgoing
      status: 'pending',
      initiated_by: profile.id,
    });

    return new Response(JSON.stringify({
      success: true,
      message: 'B2C payment initiated',
      conversation_id: b2cResult.ConversationID,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error: any) {
    console.error('B2C error:', error);
    return new Response(JSON.stringify({ success: false, error: error.message || 'B2C payment failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
