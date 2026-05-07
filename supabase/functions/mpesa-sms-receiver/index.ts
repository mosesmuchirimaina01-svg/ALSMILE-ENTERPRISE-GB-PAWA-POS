import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function parseMpesaSms(message: string) {
  if (!message.includes("Confirmed") || !message.includes("Ksh") || !message.includes("received from")) {
    return null;
  }

  const result: Record<string, any> = {};
  const codeMatch = message.match(/^([A-Z0-9]+)\s+Confirmed/);
  result.transaction_code = codeMatch?.[1] || null;

  const amountMatch = message.match(/Ksh([\d,]+\.?\d*)/);
  result.amount = amountMatch ? parseFloat(amountMatch[1].replace(/,/g, "")) : null;

  const namePhoneMatch = message.match(/received from\s+(.+?)\s+(0\d{9}|254\d{9}|\+254\d{9})/);
  result.customer_name = namePhoneMatch?.[1]?.trim() || null;
  result.phone_number = namePhoneMatch?.[2] || null;

  if (result.phone_number) {
    const cleaned = result.phone_number.replace(/\D/g, "");
    if (cleaned.startsWith("254")) result.phone_number = "0" + cleaned.slice(3);
    else if (cleaned.startsWith("+254")) result.phone_number = "0" + cleaned.slice(4);
  }

  const dateMatch = message.match(/on\s+(\d{1,2}\/\d{1,2}\/\d{2,4})\s+at\s+(\d{1,2}:\d{2}\s*[AP]M)/i);
  if (dateMatch) {
    try {
      result.transaction_date = new Date(`${dateMatch[1]} ${dateMatch[2]}`).toISOString();
    } catch { result.transaction_date = null; }
  }

  const accountMatch = message.match(/Account:\s*([^\s.]+)/i);
  result.account_reference = accountMatch?.[1] || null;

  if (!result.transaction_code || !result.amount) return null;
  return result;
}

async function matchPayment(supabase: any, company_id: string, parsed: any) {
  let matchStatus = "unmatched";
  let matchType: string | null = null;
  let matchedSaleId: string | null = null;
  let matchedCreditSaleId: string | null = null;
  let matchedArId: string | null = null;
  let overpayment = 0;
  let underpayment = 0;
  let paymentStatus = "pending";

  // 1. Match by account reference → sales
  if (parsed.account_reference) {
    const { data: sale } = await supabase
      .from("sales").select("id, total, receipt_number")
      .eq("company_id", company_id).eq("receipt_number", parsed.account_reference).maybeSingle();

    if (sale) {
      matchedSaleId = sale.id;
      matchType = "reference";
      const saleTotal = Number(sale.total);
      matchStatus = "matched";
      if (parsed.amount >= saleTotal) {
        paymentStatus = parsed.amount > saleTotal ? "overpaid" : "paid";
        overpayment = Math.max(0, parsed.amount - saleTotal);
      } else {
        paymentStatus = "partial";
        underpayment = saleTotal - parsed.amount;
      }
    }
  }

  // 2. Match by account reference → credit_sales
  if (matchStatus === "unmatched" && parsed.account_reference) {
    const { data: credit } = await supabase
      .from("credit_sales").select("id, amount, balance, customer_phone, sale_id")
      .eq("company_id", company_id).eq("status", "pending")
      .ilike("customer_name", `%${parsed.account_reference}%`)
      .limit(1).maybeSingle();

    if (credit) {
      matchedCreditSaleId = credit.id;
      matchedSaleId = credit.sale_id;
      matchType = "credit_reference";
      matchStatus = "matched";
      const bal = Number(credit.balance);
      if (parsed.amount >= bal) {
        paymentStatus = parsed.amount > bal ? "overpaid" : "paid";
        overpayment = Math.max(0, parsed.amount - bal);
      } else {
        paymentStatus = "partial";
        underpayment = bal - parsed.amount;
      }
    }
  }

  // 3. Match by phone → credit_sales
  if (matchStatus === "unmatched" && parsed.phone_number) {
    const { data: credits } = await supabase
      .from("credit_sales").select("id, amount, balance, customer_phone, sale_id")
      .eq("company_id", company_id).eq("status", "pending").eq("customer_phone", parsed.phone_number)
      .order("created_at", { ascending: true }).limit(1);

    if (credits?.length) {
      const credit = credits[0];
      matchedCreditSaleId = credit.id;
      matchedSaleId = credit.sale_id;
      matchType = "credit_phone";
      matchStatus = "matched";
      const bal = Number(credit.balance);
      if (parsed.amount >= bal) {
        paymentStatus = parsed.amount > bal ? "overpaid" : "paid";
        overpayment = Math.max(0, parsed.amount - bal);
      } else {
        paymentStatus = "partial";
        underpayment = bal - parsed.amount;
      }
    }
  }

  // 4. Match by phone → accounts_receivable
  if (matchStatus === "unmatched" && parsed.phone_number) {
    const { data: arRecords } = await supabase
      .from("accounts_receivable").select("id, original_amount, balance, customer_phone, sale_id")
      .eq("company_id", company_id).eq("status", "outstanding").eq("customer_phone", parsed.phone_number)
      .order("created_at", { ascending: true }).limit(1);

    if (arRecords?.length) {
      const ar = arRecords[0];
      matchedArId = ar.id;
      matchedSaleId = ar.sale_id;
      matchType = "ar_phone";
      matchStatus = "matched";
      const bal = Number(ar.balance);
      if (parsed.amount >= bal) {
        paymentStatus = parsed.amount > bal ? "overpaid" : "paid";
        overpayment = Math.max(0, parsed.amount - bal);
      } else {
        paymentStatus = "partial";
        underpayment = bal - parsed.amount;
      }
    }
  }

  // 5. Fallback: amount + time match on recent pending sales
  if (matchStatus === "unmatched") {
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { data: recentSales } = await supabase
      .from("sales").select("id, total, receipt_number")
      .eq("company_id", company_id).eq("total", parsed.amount).eq("payment_status", "pending")
      .gte("created_at", tenMinAgo).limit(1);

    if (recentSales?.length) {
      matchedSaleId = recentSales[0].id;
      matchType = "amount_time";
      matchStatus = "matched";
      paymentStatus = "paid";
    }
  }

  return { matchStatus, matchType, matchedSaleId, matchedCreditSaleId, matchedArId, overpayment, underpayment, paymentStatus };
}

async function applyPayment(supabase: any, company_id: string, match: any, amount: number) {
  // Update credit_sales if matched
  if (match.matchedCreditSaleId) {
    const { data: credit } = await supabase
      .from("credit_sales").select("balance, amount_paid").eq("id", match.matchedCreditSaleId).single();
    if (credit) {
      const newPaid = Number(credit.amount_paid) + amount;
      const newBalance = Math.max(0, Number(credit.balance) - amount);
      await supabase.from("credit_sales").update({
        amount_paid: newPaid,
        balance: newBalance,
        status: newBalance <= 0 ? "paid" : "pending",
      }).eq("id", match.matchedCreditSaleId);
    }
  }

  // Update accounts_receivable if matched
  if (match.matchedArId) {
    const { data: ar } = await supabase
      .from("accounts_receivable").select("balance, paid_amount").eq("id", match.matchedArId).single();
    if (ar) {
      const newPaid = Number(ar.paid_amount) + amount;
      const newBalance = Math.max(0, Number(ar.balance) - amount);
      await supabase.from("accounts_receivable").update({
        paid_amount: newPaid,
        balance: newBalance,
        status: newBalance <= 0 ? "paid" : "outstanding",
      }).eq("id", match.matchedArId);
    }
  }

  // Update sale record
  if (match.matchedSaleId) {
    await supabase.from("sales").update({
      payment_status: match.paymentStatus === "partial" ? "partial" : "paid",
      payment_method: "mpesa",
    }).eq("id", match.matchedSaleId);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const body = await req.json();

    // Handle heartbeat endpoint
    if (body.type === "heartbeat") {
      const { company_id, modem_id, sms_count } = body;
      await supabase.from("mpesa_modem_settings").update({
        modem_status: "online",
        last_heartbeat: new Date().toISOString(),
        total_sms_processed: sms_count || 0,
        last_error: null,
      }).eq("id", modem_id).eq("company_id", company_id);
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Handle modem error report
    if (body.type === "modem_error") {
      const { company_id, modem_id, error_message } = body;
      await supabase.from("mpesa_modem_settings").update({
        modem_status: "error",
        last_error: error_message,
      }).eq("id", modem_id).eq("company_id", company_id);
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { company_id, messages, sim_number } = body;

    if (!company_id || !messages || !Array.isArray(messages)) {
      return new Response(JSON.stringify({ error: "company_id and messages[] required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const results = [];

    for (const sms of messages) {
      // Step 1: Store raw SMS
      const { data: smsRecord, error: smsErr } = await supabase
        .from("sms_messages").insert({
          company_id, sim_number: sim_number || null,
          sender: sms.sender || "unknown", message: sms.message,
          received_at: sms.received_at || new Date().toISOString(),
        }).select().single();

      if (smsErr) { results.push({ message: sms.message, error: smsErr.message }); continue; }

      await supabase.from("mpesa_sms_audit_logs").insert({
        company_id, event_type: "sms_received", sms_message_id: smsRecord.id,
        event_data: { sender: sms.sender, length: sms.message.length },
      });

      // Step 2: Parse
      const parsed = parseMpesaSms(sms.message);
      if (!parsed) {
        await supabase.from("sms_messages").update({ processed: true, processing_status: "not_mpesa" }).eq("id", smsRecord.id);
        results.push({ id: smsRecord.id, status: "not_mpesa" });
        continue;
      }

      await supabase.from("mpesa_sms_audit_logs").insert({
        company_id, event_type: "sms_parsed", sms_message_id: smsRecord.id, event_data: parsed,
      });

      // Step 3: Duplicate check
      const { data: existing } = await supabase
        .from("parsed_mpesa_payments").select("id")
        .eq("transaction_code", parsed.transaction_code).eq("company_id", company_id).maybeSingle();

      if (existing) {
        await supabase.from("sms_messages").update({ processed: true, processing_status: "duplicate" }).eq("id", smsRecord.id);
        await supabase.from("mpesa_sms_audit_logs").insert({
          company_id, event_type: "duplicate_detected", sms_message_id: smsRecord.id,
          event_data: { transaction_code: parsed.transaction_code },
        });
        results.push({ id: smsRecord.id, status: "duplicate", transaction_code: parsed.transaction_code });
        continue;
      }

      // Step 4: Smart matching
      const match = await matchPayment(supabase, company_id, parsed);

      // Step 5: Insert parsed payment
      const { data: parsedPayment } = await supabase
        .from("parsed_mpesa_payments").insert({
          company_id, sms_message_id: smsRecord.id,
          transaction_code: parsed.transaction_code, amount: parsed.amount,
          phone_number: parsed.phone_number || "", customer_name: parsed.customer_name,
          transaction_date: parsed.transaction_date, account_reference: parsed.account_reference,
          match_status: match.matchStatus, matched_sale_id: match.matchedSaleId,
          matched_credit_sale_id: match.matchedCreditSaleId, matched_ar_id: match.matchedArId,
          match_type: match.matchType, payment_status: match.paymentStatus,
          overpayment_amount: match.overpayment, underpayment_amount: match.underpayment,
        }).select().single();

      await supabase.from("sms_messages").update({
        processed: true, processing_status: match.matchStatus === "matched" ? "matched" : "parsed_unmatched",
      }).eq("id", smsRecord.id);

      await supabase.from("mpesa_sms_audit_logs").insert({
        company_id, event_type: match.matchStatus === "matched" ? "invoice_matched" : "unmatched_payment",
        sms_message_id: smsRecord.id, parsed_payment_id: parsedPayment?.id,
        event_data: { match_status: match.matchStatus, match_type: match.matchType, payment_status: match.paymentStatus },
      });

      // Auto-confirm if enabled
      const { data: modemSettings } = await supabase
        .from("mpesa_modem_settings").select("enable_auto_confirm")
        .eq("company_id", company_id).limit(1).maybeSingle();

      if (match.matchStatus === "matched" && modemSettings?.enable_auto_confirm) {
        await applyPayment(supabase, company_id, match, parsed.amount);
        await supabase.from("parsed_mpesa_payments").update({ payment_status: "confirmed" }).eq("id", parsedPayment?.id);
        await supabase.from("mpesa_sms_audit_logs").insert({
          company_id, event_type: "payment_auto_confirmed", parsed_payment_id: parsedPayment?.id,
          event_data: { sale_id: match.matchedSaleId, credit_sale_id: match.matchedCreditSaleId, ar_id: match.matchedArId },
        });
      }

      results.push({
        id: smsRecord.id, parsed_payment_id: parsedPayment?.id,
        status: match.matchStatus, match_type: match.matchType,
        payment_status: match.paymentStatus, transaction_code: parsed.transaction_code,
      });
    }

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
