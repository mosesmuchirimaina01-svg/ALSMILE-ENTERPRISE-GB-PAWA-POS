
-- SMS Messages table (raw SMS storage)
CREATE TABLE public.sms_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  sim_number text,
  sender text NOT NULL,
  message text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed boolean DEFAULT false,
  processing_status text DEFAULT 'pending',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.sms_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company users can view sms" ON public.sms_messages
  FOR SELECT USING (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

CREATE POLICY "Company users can insert sms" ON public.sms_messages
  FOR INSERT WITH CHECK (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

CREATE POLICY "Company users can update sms" ON public.sms_messages
  FOR UPDATE USING (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

-- Parsed M-Pesa Payments (extracted from SMS)
CREATE TABLE public.parsed_mpesa_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  sms_message_id uuid REFERENCES public.sms_messages(id),
  transaction_code text NOT NULL,
  amount numeric NOT NULL,
  phone_number text NOT NULL,
  customer_name text,
  transaction_date timestamptz,
  account_reference text,
  match_status text DEFAULT 'unmatched',
  matched_invoice_id uuid,
  matched_sale_id uuid,
  match_type text,
  payment_status text DEFAULT 'pending',
  overpayment_amount numeric DEFAULT 0,
  underpayment_amount numeric DEFAULT 0,
  matched_by uuid REFERENCES auth.users(id),
  matched_at timestamptz,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(transaction_code, company_id)
);

ALTER TABLE public.parsed_mpesa_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company users can view parsed payments" ON public.parsed_mpesa_payments
  FOR SELECT USING (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

CREATE POLICY "Company users can insert parsed payments" ON public.parsed_mpesa_payments
  FOR INSERT WITH CHECK (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

CREATE POLICY "Company users can update parsed payments" ON public.parsed_mpesa_payments
  FOR UPDATE USING (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

-- M-Pesa Audit Logs
CREATE TABLE public.mpesa_sms_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  event_type text NOT NULL,
  event_data jsonb,
  sms_message_id uuid REFERENCES public.sms_messages(id),
  parsed_payment_id uuid REFERENCES public.parsed_mpesa_payments(id),
  user_id uuid,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.mpesa_sms_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company users can view mpesa audit" ON public.mpesa_sms_audit_logs
  FOR SELECT USING (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

CREATE POLICY "Company users can insert mpesa audit" ON public.mpesa_sms_audit_logs
  FOR INSERT WITH CHECK (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

-- M-Pesa Modem Settings
CREATE TABLE public.mpesa_modem_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL UNIQUE,
  enable_modem boolean DEFAULT false,
  enable_auto_confirm boolean DEFAULT false,
  enable_smart_matching boolean DEFAULT true,
  enable_partial_payments boolean DEFAULT true,
  enable_overpayment_wallet boolean DEFAULT false,
  com_port text DEFAULT 'COM3',
  baud_rate integer DEFAULT 9600,
  sim_phone_number text,
  polling_interval integer DEFAULT 3,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.mpesa_modem_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company admins can manage modem settings" ON public.mpesa_modem_settings
  FOR ALL USING (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid() AND profiles.role = ANY(ARRAY['admin'::user_role, 'super_admin'::user_role])));

CREATE POLICY "Company users can view modem settings" ON public.mpesa_modem_settings
  FOR SELECT USING (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));
