-- =====================================================
-- ACCOUNT LEDGER (AL) DATABASE SCHEMA
-- Complete double-entry accounting system for POS
-- =====================================================

-- Chart of Accounts
CREATE TABLE IF NOT EXISTS public.chart_of_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  account_code TEXT NOT NULL,
  account_name TEXT NOT NULL,
  account_type TEXT NOT NULL CHECK (account_type IN ('asset', 'liability', 'equity', 'revenue', 'expense', 'contra')),
  account_category TEXT NOT NULL, -- e.g., 'cash', 'bank', 'inventory', 'receivables', 'payables', 'sales', 'cogs'
  parent_account_id UUID REFERENCES chart_of_accounts(id),
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  opening_balance DECIMAL(15,2) DEFAULT 0,
  current_balance DECIMAL(15,2) DEFAULT 0,
  normal_balance TEXT NOT NULL CHECK (normal_balance IN ('debit', 'credit')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(company_id, account_code)
);

-- Journal Entries (Header)
CREATE TABLE IF NOT EXISTS public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  entry_number TEXT NOT NULL,
  entry_date DATE NOT NULL,
  description TEXT NOT NULL,
  reference_type TEXT, -- 'sale', 'expense', 'payment', 'adjustment', 'manual'
  reference_id UUID, -- Link to sales, expenses, etc.
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'posted', 'reversed')),
  total_debit DECIMAL(15,2) NOT NULL,
  total_credit DECIMAL(15,2) NOT NULL,
  is_balanced BOOLEAN GENERATED ALWAYS AS (total_debit = total_credit) STORED,
  posted_at TIMESTAMPTZ,
  posted_by UUID REFERENCES profiles(id),
  created_by UUID REFERENCES profiles(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(company_id, entry_number)
);

-- Journal Entry Lines (Detail)
CREATE TABLE IF NOT EXISTS public.journal_entry_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_entry_id UUID REFERENCES journal_entries(id) ON DELETE CASCADE NOT NULL,
  account_id UUID REFERENCES chart_of_accounts(id) NOT NULL,
  description TEXT,
  debit_amount DECIMAL(15,2) DEFAULT 0,
  credit_amount DECIMAL(15,2) DEFAULT 0,
  line_order INT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Fiscal Periods
CREATE TABLE IF NOT EXISTS public.fiscal_periods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  period_name TEXT NOT NULL,
  period_type TEXT NOT NULL CHECK (period_type IN ('monthly', 'quarterly', 'yearly')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'locked')),
  closed_at TIMESTAMPTZ,
  closed_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(company_id, period_name)
);

-- Tax Ledger
CREATE TABLE IF NOT EXISTS public.tax_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  tax_type TEXT NOT NULL, -- 'VAT', 'GST', 'Sales Tax'
  tax_rate DECIMAL(5,2) NOT NULL,
  transaction_date DATE NOT NULL,
  reference_type TEXT NOT NULL, -- 'sale', 'purchase'
  reference_id UUID,
  taxable_amount DECIMAL(15,2) NOT NULL,
  tax_amount DECIMAL(15,2) NOT NULL,
  is_collected BOOLEAN DEFAULT false, -- collected from customer
  is_payable BOOLEAN DEFAULT false, -- owed to government
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Accounts Receivable Ledger
CREATE TABLE IF NOT EXISTS public.accounts_receivable (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT,
  sale_id UUID REFERENCES sales(id),
  invoice_number TEXT,
  invoice_date DATE NOT NULL,
  due_date DATE,
  original_amount DECIMAL(15,2) NOT NULL,
  paid_amount DECIMAL(15,2) DEFAULT 0,
  balance DECIMAL(15,2) GENERATED ALWAYS AS (original_amount - paid_amount) STORED,
  status TEXT NOT NULL DEFAULT 'outstanding' CHECK (status IN ('outstanding', 'partial', 'paid', 'overdue', 'written_off')),
  aging_bucket TEXT, -- '0-30', '31-60', '61-90', '90+'
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Accounts Payable Ledger
CREATE TABLE IF NOT EXISTS public.accounts_payable (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  supplier_id UUID REFERENCES suppliers(id),
  invoice_number TEXT NOT NULL,
  invoice_date DATE NOT NULL,
  due_date DATE,
  original_amount DECIMAL(15,2) NOT NULL,
  paid_amount DECIMAL(15,2) DEFAULT 0,
  balance DECIMAL(15,2) GENERATED ALWAYS AS (original_amount - paid_amount) STORED,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'partial', 'paid', 'overdue')),
  payment_terms TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Cash Register / Drawer Ledger
CREATE TABLE IF NOT EXISTS public.cash_register_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  shift_id UUID REFERENCES shifts(id),
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('opening', 'sale', 'expense', 'payment_in', 'payout', 'adjustment', 'closing')),
  amount DECIMAL(15,2) NOT NULL,
  running_balance DECIMAL(15,2) NOT NULL,
  reference_type TEXT,
  reference_id UUID,
  notes TEXT,
  recorded_by UUID REFERENCES profiles(id) NOT NULL,
  recorded_at TIMESTAMPTZ DEFAULT now()
);

-- Inventory Valuation Ledger
CREATE TABLE IF NOT EXISTS public.inventory_valuation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  valuation_date DATE NOT NULL,
  valuation_method TEXT NOT NULL CHECK (valuation_method IN ('fifo', 'lifo', 'weighted_avg')),
  quantity_on_hand INT NOT NULL,
  unit_cost DECIMAL(15,4) NOT NULL,
  total_value DECIMAL(15,2) NOT NULL,
  cogs_this_period DECIMAL(15,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Financial Period Snapshots (for P&L, Balance Sheet)
CREATE TABLE IF NOT EXISTS public.financial_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  snapshot_type TEXT NOT NULL CHECK (snapshot_type IN ('daily', 'monthly', 'quarterly', 'yearly')),
  snapshot_date DATE NOT NULL,
  total_revenue DECIMAL(15,2) DEFAULT 0,
  total_cogs DECIMAL(15,2) DEFAULT 0,
  gross_profit DECIMAL(15,2) GENERATED ALWAYS AS (total_revenue - total_cogs) STORED,
  total_expenses DECIMAL(15,2) DEFAULT 0,
  net_profit DECIMAL(15,2) GENERATED ALWAYS AS (total_revenue - total_cogs - total_expenses) STORED,
  total_assets DECIMAL(15,2) DEFAULT 0,
  total_liabilities DECIMAL(15,2) DEFAULT 0,
  total_equity DECIMAL(15,2) DEFAULT 0,
  cash_on_hand DECIMAL(15,2) DEFAULT 0,
  accounts_receivable_total DECIMAL(15,2) DEFAULT 0,
  accounts_payable_total DECIMAL(15,2) DEFAULT 0,
  inventory_value DECIMAL(15,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(company_id, snapshot_type, snapshot_date)
);

-- Enable RLS on all tables
ALTER TABLE public.chart_of_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entry_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fiscal_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tax_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts_receivable ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts_payable ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_register_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_valuation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_snapshots ENABLE ROW LEVEL SECURITY;

-- RLS Policies for chart_of_accounts
CREATE POLICY "Users can view own company accounts" ON public.chart_of_accounts
  FOR SELECT USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Managers can manage accounts" ON public.chart_of_accounts
  FOR ALL USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid() AND role IN ('admin', 'manager', 'super_admin')));

-- RLS Policies for journal_entries
CREATE POLICY "Users can view own company journals" ON public.journal_entries
  FOR SELECT USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Managers can manage journals" ON public.journal_entries
  FOR ALL USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid() AND role IN ('admin', 'manager', 'super_admin')));

-- RLS Policies for journal_entry_lines
CREATE POLICY "Users can view journal lines" ON public.journal_entry_lines
  FOR SELECT USING (journal_entry_id IN (SELECT id FROM journal_entries WHERE company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid())));

CREATE POLICY "Managers can manage journal lines" ON public.journal_entry_lines
  FOR ALL USING (journal_entry_id IN (SELECT id FROM journal_entries WHERE company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid() AND role IN ('admin', 'manager', 'super_admin'))));

-- RLS Policies for fiscal_periods
CREATE POLICY "Users can view fiscal periods" ON public.fiscal_periods
  FOR SELECT USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Managers can manage fiscal periods" ON public.fiscal_periods
  FOR ALL USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid() AND role IN ('admin', 'manager', 'super_admin')));

-- RLS Policies for tax_ledger
CREATE POLICY "Users can view tax ledger" ON public.tax_ledger
  FOR SELECT USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Managers can manage tax ledger" ON public.tax_ledger
  FOR ALL USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid() AND role IN ('admin', 'manager', 'super_admin')));

-- RLS Policies for accounts_receivable
CREATE POLICY "Users can view AR" ON public.accounts_receivable
  FOR SELECT USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Managers can manage AR" ON public.accounts_receivable
  FOR ALL USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid() AND role IN ('admin', 'manager', 'super_admin')));

-- RLS Policies for accounts_payable
CREATE POLICY "Users can view AP" ON public.accounts_payable
  FOR SELECT USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Managers can manage AP" ON public.accounts_payable
  FOR ALL USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid() AND role IN ('admin', 'manager', 'super_admin')));

-- RLS Policies for cash_register_ledger
CREATE POLICY "Users can view cash register" ON public.cash_register_ledger
  FOR SELECT USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Managers can manage cash register" ON public.cash_register_ledger
  FOR ALL USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid() AND role IN ('admin', 'manager', 'super_admin', 'cashier')));

-- RLS Policies for inventory_valuation
CREATE POLICY "Users can view inventory valuation" ON public.inventory_valuation
  FOR SELECT USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Managers can manage inventory valuation" ON public.inventory_valuation
  FOR ALL USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid() AND role IN ('admin', 'manager', 'super_admin')));

-- RLS Policies for financial_snapshots
CREATE POLICY "Users can view financial snapshots" ON public.financial_snapshots
  FOR SELECT USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Managers can manage financial snapshots" ON public.financial_snapshots
  FOR ALL USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid() AND role IN ('admin', 'manager', 'super_admin')));

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_coa_company ON chart_of_accounts(company_id);
CREATE INDEX IF NOT EXISTS idx_journal_entries_company ON journal_entries(company_id, entry_date);
CREATE INDEX IF NOT EXISTS idx_ar_company ON accounts_receivable(company_id, status);
CREATE INDEX IF NOT EXISTS idx_ap_company ON accounts_payable(company_id, status);
CREATE INDEX IF NOT EXISTS idx_cash_register_shift ON cash_register_ledger(shift_id);
CREATE INDEX IF NOT EXISTS idx_tax_ledger_date ON tax_ledger(company_id, transaction_date);
CREATE INDEX IF NOT EXISTS idx_financial_snapshots ON financial_snapshots(company_id, snapshot_type, snapshot_date);