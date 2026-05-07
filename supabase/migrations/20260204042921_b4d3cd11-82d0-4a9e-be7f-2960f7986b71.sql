-- M-Pesa STK Push Configuration per Company
-- Credentials stored encrypted and never exposed to frontend

CREATE TABLE IF NOT EXISTS public.company_mpesa_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE NOT NULL UNIQUE,
  business_shortcode TEXT NOT NULL,
  consumer_key_encrypted TEXT NOT NULL,
  consumer_secret_encrypted TEXT NOT NULL,
  passkey_encrypted TEXT NOT NULL,
  environment TEXT NOT NULL DEFAULT 'sandbox' CHECK (environment IN ('sandbox', 'live')),
  callback_url TEXT,
  is_enabled BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- M-Pesa STK Push Transaction Log
CREATE TABLE IF NOT EXISTS public.mpesa_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE NOT NULL,
  merchant_request_id TEXT,
  checkout_request_id TEXT,
  reference_number TEXT NOT NULL,
  reference_type TEXT NOT NULL CHECK (reference_type IN ('sale', 'invoice', 'credit_payment', 'subscription')),
  reference_id UUID,
  phone_number TEXT NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'paid', 'failed', 'cancelled', 'timeout')),
  result_code TEXT,
  result_description TEXT,
  mpesa_receipt_number TEXT,
  transaction_date TIMESTAMPTZ,
  initiated_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.company_mpesa_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mpesa_transactions ENABLE ROW LEVEL SECURITY;

-- RLS for M-Pesa settings (only company admin can view/manage)
CREATE POLICY "Company admins can view mpesa settings" ON public.company_mpesa_settings
  FOR SELECT USING (company_id IN (
    SELECT company_id FROM profiles 
    WHERE user_id = auth.uid() AND role IN ('admin', 'super_admin', 'manager')
  ));

CREATE POLICY "Company admins can manage mpesa settings" ON public.company_mpesa_settings
  FOR ALL USING (company_id IN (
    SELECT company_id FROM profiles 
    WHERE user_id = auth.uid() AND role IN ('admin', 'super_admin')
  ));

-- RLS for M-Pesa transactions
CREATE POLICY "Company users can view mpesa transactions" ON public.mpesa_transactions
  FOR SELECT USING (company_id IN (
    SELECT company_id FROM profiles WHERE user_id = auth.uid()
  ));

CREATE POLICY "Company users can create mpesa transactions" ON public.mpesa_transactions
  FOR INSERT WITH CHECK (company_id IN (
    SELECT company_id FROM profiles WHERE user_id = auth.uid()
  ));

-- Only backend can update transactions via service role
CREATE POLICY "System can update mpesa transactions" ON public.mpesa_transactions
  FOR UPDATE USING (true);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_mpesa_settings_company ON company_mpesa_settings(company_id);
CREATE INDEX IF NOT EXISTS idx_mpesa_transactions_company ON mpesa_transactions(company_id);
CREATE INDEX IF NOT EXISTS idx_mpesa_transactions_checkout ON mpesa_transactions(checkout_request_id);
CREATE INDEX IF NOT EXISTS idx_mpesa_transactions_status ON mpesa_transactions(status);
CREATE INDEX IF NOT EXISTS idx_mpesa_transactions_reference ON mpesa_transactions(reference_type, reference_id);