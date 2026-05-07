import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Decrypt credentials
async function decryptCredential(ciphertext: string, encryptionKey: string): Promise<string> {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  
  // Decode base64
  const combined = Uint8Array.from(atob(ciphertext), c => c.charCodeAt(0));
  
  // Extract IV and encrypted data
  const iv = combined.slice(0, 12);
  const encrypted = combined.slice(12);
  
  // Derive key
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(encryptionKey.padEnd(32, '0').slice(0, 32)),
    { name: "AES-GCM" },
    false,
    ["decrypt"]
  );
  
  // Decrypt
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    keyMaterial,
    encrypted
  );
  
  return decoder.decode(decrypted);
}

// Generate M-Pesa access token
async function getAccessToken(
  consumerKey: string,
  consumerSecret: string,
  environment: string
): Promise<string> {
  const baseUrl = environment === 'live' 
    ? 'https://api.safaricom.co.ke' 
    : 'https://sandbox.safaricom.co.ke';
  
  const auth = btoa(`${consumerKey}:${consumerSecret}`);
  
  const response = await fetch(`${baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
    method: 'GET',
    headers: {
      'Authorization': `Basic ${auth}`,
    },
  });

  if (!response.ok) {
    const error = await response.text();
    console.error('Token error:', error);
    throw new Error('Failed to get access token');
  }

  const data = await response.json();
  return data.access_token;
}

// Generate STK Push password
function generatePassword(shortcode: string, passkey: string, timestamp: string): string {
  return btoa(`${shortcode}${passkey}${timestamp}`);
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

    // Verify authentication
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

    // Get user's company
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, company_id')
      .eq('user_id', user.id)
      .single();

    if (!profile?.company_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'No company associated' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json();
    const {
      phone_number,
      amount,
      reference_number,
      reference_type,
      reference_id,
      description,
    } = body;

    // Validate input
    if (!phone_number || !amount || !reference_number) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Format phone number (remove leading 0 or +, ensure starts with 254)
    let formattedPhone = phone_number.replace(/\D/g, '');
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '254' + formattedPhone.slice(1);
    } else if (formattedPhone.startsWith('+')) {
      formattedPhone = formattedPhone.slice(1);
    } else if (!formattedPhone.startsWith('254')) {
      formattedPhone = '254' + formattedPhone;
    }

    // Get M-Pesa settings for company
    const { data: mpesaSettings, error: settingsError } = await supabase
      .from('company_mpesa_settings')
      .select('*')
      .eq('company_id', profile.company_id)
      .single();

    if (settingsError || !mpesaSettings) {
      return new Response(
        JSON.stringify({ success: false, error: 'M-Pesa not configured for this company' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!mpesaSettings.is_enabled) {
      return new Response(
        JSON.stringify({ success: false, error: 'M-Pesa payments are disabled' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Decrypt credentials
    const consumerKey = await decryptCredential(mpesaSettings.consumer_key_encrypted, encryptionKey);
    const consumerSecret = await decryptCredential(mpesaSettings.consumer_secret_encrypted, encryptionKey);
    const passkey = await decryptCredential(mpesaSettings.passkey_encrypted, encryptionKey);

    // Get access token
    const accessToken = await getAccessToken(consumerKey, consumerSecret, mpesaSettings.environment);

    // Generate timestamp and password
    const timestamp = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14);
    const password = generatePassword(mpesaSettings.business_shortcode, passkey, timestamp);

    // Prepare STK Push request
    const baseUrl = mpesaSettings.environment === 'live' 
      ? 'https://api.safaricom.co.ke' 
      : 'https://sandbox.safaricom.co.ke';

    const stkPayload = {
      BusinessShortCode: mpesaSettings.business_shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: Math.round(amount),
      PartyA: formattedPhone,
      PartyB: mpesaSettings.business_shortcode,
      PhoneNumber: formattedPhone,
      CallBackURL: mpesaSettings.callback_url || `${supabaseUrl}/functions/v1/mpesa-callback`,
      AccountReference: reference_number.slice(0, 12),
      TransactionDesc: (description || 'Payment').slice(0, 13),
    };

    console.log('Sending STK Push:', { ...stkPayload, Password: '***' });

    const stkResponse = await fetch(`${baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(stkPayload),
    });

    const stkResult = await stkResponse.json();
    console.log('STK Response:', stkResult);

    if (stkResult.ResponseCode !== '0') {
      throw new Error(stkResult.ResponseDescription || 'STK Push failed');
    }

    // Create transaction record
    const { data: transaction, error: txError } = await supabase
      .from('mpesa_transactions')
      .insert({
        company_id: profile.company_id,
        merchant_request_id: stkResult.MerchantRequestID,
        checkout_request_id: stkResult.CheckoutRequestID,
        reference_number,
        reference_type: reference_type || 'sale',
        reference_id,
        phone_number: formattedPhone,
        amount,
        status: 'pending',
        initiated_by: profile.id,
      })
      .select()
      .single();

    if (txError) {
      console.error('Failed to create transaction record:', txError);
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: 'STK Push sent successfully',
        transaction_id: transaction?.id,
        checkout_request_id: stkResult.CheckoutRequestID,
        merchant_request_id: stkResult.MerchantRequestID,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('STK Push error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || 'STK Push failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
