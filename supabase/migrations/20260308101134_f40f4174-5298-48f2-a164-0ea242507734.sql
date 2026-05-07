
-- Loyalty members table
CREATE TABLE public.loyalty_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id) NOT NULL,
  customer_name text NOT NULL,
  phone_number text NOT NULL,
  loyalty_number text NOT NULL,
  points_balance integer NOT NULL DEFAULT 0,
  total_points_earned integer NOT NULL DEFAULT 0,
  total_points_redeemed integer NOT NULL DEFAULT 0,
  tier text NOT NULL DEFAULT 'bronze',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id, loyalty_number),
  UNIQUE(company_id, phone_number)
);

-- Loyalty transactions table
CREATE TABLE public.loyalty_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id) NOT NULL,
  member_id uuid REFERENCES public.loyalty_members(id) ON DELETE CASCADE NOT NULL,
  transaction_type text NOT NULL, -- 'earn', 'redeem', 'adjust', 'welcome_bonus'
  points integer NOT NULL,
  sale_id uuid REFERENCES public.sales(id),
  description text,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Loyalty settings table (per company)
CREATE TABLE public.loyalty_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id) NOT NULL UNIQUE,
  enabled boolean NOT NULL DEFAULT false,
  points_per_ksh integer NOT NULL DEFAULT 1,
  redemption_rate integer NOT NULL DEFAULT 100,
  min_redemption integer NOT NULL DEFAULT 500,
  welcome_bonus integer NOT NULL DEFAULT 50,
  min_purchase_for_points numeric NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.loyalty_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_settings ENABLE ROW LEVEL SECURITY;

-- RLS policies for loyalty_members
CREATE POLICY "Company users can view loyalty members" ON public.loyalty_members
  FOR SELECT USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Company staff can manage loyalty members" ON public.loyalty_members
  FOR ALL USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()))
  WITH CHECK (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()));

-- RLS policies for loyalty_transactions
CREATE POLICY "Company users can view loyalty transactions" ON public.loyalty_transactions
  FOR SELECT USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Company staff can create loyalty transactions" ON public.loyalty_transactions
  FOR INSERT WITH CHECK (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()));

-- RLS policies for loyalty_settings
CREATE POLICY "Company users can view loyalty settings" ON public.loyalty_settings
  FOR SELECT USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Admins can manage loyalty settings" ON public.loyalty_settings
  FOR ALL USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid() AND role IN ('admin', 'super_admin')))
  WITH CHECK (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid() AND role IN ('admin', 'super_admin')));

-- Triggers for updated_at
CREATE TRIGGER update_loyalty_members_updated_at BEFORE UPDATE ON public.loyalty_members
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_loyalty_settings_updated_at BEFORE UPDATE ON public.loyalty_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
