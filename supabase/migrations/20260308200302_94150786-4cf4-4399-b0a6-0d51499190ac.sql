
-- Add modem heartbeat tracking
ALTER TABLE mpesa_modem_settings 
  ADD COLUMN IF NOT EXISTS modem_status text DEFAULT 'offline',
  ADD COLUMN IF NOT EXISTS last_heartbeat timestamp with time zone,
  ADD COLUMN IF NOT EXISTS modem_label text DEFAULT 'Primary Modem',
  ADD COLUMN IF NOT EXISTS total_sms_processed integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_error text;

-- Support multiple modems per company - remove unique constraint if exists, add multi-modem
-- First drop the unique constraint on company_id if it exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'mpesa_modem_settings_company_id_key') THEN
    ALTER TABLE mpesa_modem_settings DROP CONSTRAINT mpesa_modem_settings_company_id_key;
  END IF;
END $$;

-- Add matched_credit_sale_id to parsed_mpesa_payments for credit sale matching
ALTER TABLE parsed_mpesa_payments
  ADD COLUMN IF NOT EXISTS matched_credit_sale_id uuid REFERENCES credit_sales(id),
  ADD COLUMN IF NOT EXISTS matched_ar_id uuid REFERENCES accounts_receivable(id),
  ADD COLUMN IF NOT EXISTS retry_count integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_retry_at timestamp with time zone;

-- Service role policy for edge function operations on parsed_mpesa_payments
CREATE POLICY "Service role full access parsed payments"
ON parsed_mpesa_payments
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- Service role policy for sms_messages  
CREATE POLICY "Service role full access sms"
ON sms_messages
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- Service role policy for mpesa_sms_audit_logs
CREATE POLICY "Service role full access audit"
ON mpesa_sms_audit_logs
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- Service role policy for mpesa_modem_settings
CREATE POLICY "Service role full access modem settings"
ON mpesa_modem_settings
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);
