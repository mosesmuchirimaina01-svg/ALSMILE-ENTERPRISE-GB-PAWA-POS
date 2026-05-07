import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    const body = await req.json();
    console.log('M-Pesa Callback received:', JSON.stringify(body, null, 2));

    // Extract callback data
    const { Body } = body;
    if (!Body?.stkCallback) {
      console.error('Invalid callback structure');
      return new Response(
        JSON.stringify({ ResultCode: 0, ResultDesc: 'Accepted' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const callback = Body.stkCallback;
    const {
      MerchantRequestID,
      CheckoutRequestID,
      ResultCode,
      ResultDesc,
      CallbackMetadata,
    } = callback;

    // Find the transaction
    const { data: transaction, error: findError } = await supabase
      .from('mpesa_transactions')
      .select('*')
      .eq('checkout_request_id', CheckoutRequestID)
      .single();

    if (findError || !transaction) {
      console.error('Transaction not found:', CheckoutRequestID);
      // Still return success to M-Pesa
      return new Response(
        JSON.stringify({ ResultCode: 0, ResultDesc: 'Accepted' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check for duplicate callback (idempotency)
    if (transaction.status !== 'pending' && transaction.status !== 'processing') {
      console.log('Duplicate callback ignored for:', CheckoutRequestID);
      return new Response(
        JSON.stringify({ ResultCode: 0, ResultDesc: 'Already processed' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Process based on result
    let updateData: Record<string, any> = {
      result_code: String(ResultCode),
      result_description: ResultDesc,
      updated_at: new Date().toISOString(),
    };

    if (ResultCode === 0) {
      // Success - extract metadata
      const metadata = CallbackMetadata?.Item || [];
      const getMetaValue = (name: string) => {
        const item = metadata.find((m: any) => m.Name === name);
        return item?.Value;
      };

      updateData.status = 'paid';
      updateData.mpesa_receipt_number = getMetaValue('MpesaReceiptNumber');
      updateData.transaction_date = new Date().toISOString();
      
      console.log('Payment successful:', {
        receipt: updateData.mpesa_receipt_number,
        amount: getMetaValue('Amount'),
        phone: getMetaValue('PhoneNumber'),
      });

      // Handle reference - update the linked entity
      if (transaction.reference_type === 'sale' && transaction.reference_id) {
        const { error: saleError } = await supabase
          .from('sales')
          .update({
            payment_status: 'paid',
            mpesa_receipt: updateData.mpesa_receipt_number,
            updated_at: new Date().toISOString(),
          })
          .eq('id', transaction.reference_id);

        if (saleError) {
          console.error('Failed to update sale:', saleError);
        }
      } else if (transaction.reference_type === 'credit_payment' && transaction.reference_id) {
        // Update credit sale payment
        const { data: creditSale } = await supabase
          .from('credit_sales')
          .select('amount_paid, amount')
          .eq('id', transaction.reference_id)
          .single();

        if (creditSale) {
          const newPaid = Number(creditSale.amount_paid) + Number(transaction.amount);
          const newStatus = newPaid >= Number(creditSale.amount) ? 'paid' : 'partial';
          
          await supabase
            .from('credit_sales')
            .update({
              amount_paid: newPaid,
              balance: Number(creditSale.amount) - newPaid,
              status: newStatus,
              updated_at: new Date().toISOString(),
            })
            .eq('id', transaction.reference_id);
        }
      }

    } else {
      // Failed or cancelled
      updateData.status = ResultCode === 1032 ? 'cancelled' : 'failed';
      console.log('Payment failed:', ResultDesc);
    }

    // Update transaction
    const { error: updateError } = await supabase
      .from('mpesa_transactions')
      .update(updateData)
      .eq('id', transaction.id);

    if (updateError) {
      console.error('Failed to update transaction:', updateError);
    }

    // Log the callback
    await supabase.from('audit_logs').insert({
      company_id: transaction.company_id,
      user_id: transaction.initiated_by || transaction.company_id,
      action: 'mpesa_callback',
      entity_type: 'mpesa_transaction',
      entity_id: transaction.id,
      new_values: {
        result_code: ResultCode,
        result_desc: ResultDesc,
        status: updateData.status,
        receipt: updateData.mpesa_receipt_number,
      }
    });

    // Return success to Safaricom
    return new Response(
      JSON.stringify({ ResultCode: 0, ResultDesc: 'Accepted' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Callback processing error:', error);
    // Still return success to prevent retries
    return new Response(
      JSON.stringify({ ResultCode: 0, ResultDesc: 'Accepted' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
