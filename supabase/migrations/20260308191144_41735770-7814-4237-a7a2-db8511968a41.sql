
-- Add missing columns to suppliers table
ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS tax_pin text;
ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS payment_terms text DEFAULT 'cash';
ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS opening_balance numeric DEFAULT 0;
ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS notes text;

-- Create purchase_order_items table
CREATE TABLE IF NOT EXISTS purchase_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id uuid NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES products(id),
  product_name text NOT NULL,
  product_code text,
  quantity integer NOT NULL DEFAULT 0,
  received_quantity integer NOT NULL DEFAULT 0,
  unit_price numeric NOT NULL DEFAULT 0,
  discount numeric DEFAULT 0,
  tax numeric DEFAULT 0,
  total_price numeric NOT NULL DEFAULT 0,
  company_id uuid REFERENCES companies(id),
  created_at timestamptz DEFAULT now()
);

-- Add missing columns to purchase_orders
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES profiles(id);
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS notes text;
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS subtotal numeric DEFAULT 0;
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS tax_amount numeric DEFAULT 0;
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS discount_amount numeric DEFAULT 0;

-- Create supplier_payments table
CREATE TABLE IF NOT EXISTS supplier_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id uuid NOT NULL REFERENCES suppliers(id),
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  payment_method text NOT NULL DEFAULT 'cash',
  amount numeric NOT NULL,
  reference_number text,
  notes text,
  paid_by uuid REFERENCES profiles(id),
  company_id uuid REFERENCES companies(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create supplier_ledger table
CREATE TABLE IF NOT EXISTS supplier_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id uuid NOT NULL REFERENCES suppliers(id),
  entry_date date NOT NULL DEFAULT CURRENT_DATE,
  reference text,
  description text NOT NULL,
  debit_amount numeric DEFAULT 0,
  credit_amount numeric DEFAULT 0,
  balance numeric DEFAULT 0,
  reference_type text,
  reference_id uuid,
  company_id uuid REFERENCES companies(id),
  created_at timestamptz DEFAULT now()
);

-- Enable RLS on new tables
ALTER TABLE purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_ledger ENABLE ROW LEVEL SECURITY;

-- RLS policies for purchase_order_items
CREATE POLICY "Company users can view PO items" ON purchase_order_items FOR SELECT
  USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid()));

CREATE POLICY "Managers can manage PO items" ON purchase_order_items FOR ALL
  USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid() AND p.role IN ('admin', 'manager', 'super_admin')));

-- RLS policies for supplier_payments
CREATE POLICY "Company users can view supplier payments" ON supplier_payments FOR SELECT
  USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid()));

CREATE POLICY "Managers can manage supplier payments" ON supplier_payments FOR ALL
  USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid() AND p.role IN ('admin', 'manager', 'super_admin')));

-- RLS policies for supplier_ledger
CREATE POLICY "Company users can view supplier ledger" ON supplier_ledger FOR SELECT
  USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid()));

CREATE POLICY "Managers can manage supplier ledger" ON supplier_ledger FOR ALL
  USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid() AND p.role IN ('admin', 'manager', 'super_admin')));

-- RLS for purchase_orders (if not already set)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'purchase_orders' AND policyname = 'Company users can view POs') THEN
    EXECUTE 'CREATE POLICY "Company users can view POs" ON purchase_orders FOR SELECT USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid()))';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'purchase_orders' AND policyname = 'Managers can manage POs') THEN
    EXECUTE 'CREATE POLICY "Managers can manage POs" ON purchase_orders FOR ALL USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid() AND p.role IN (''admin'', ''manager'', ''super_admin'')))';
  END IF;
END $$;

-- Updated_at triggers
CREATE OR REPLACE TRIGGER update_supplier_payments_updated_at BEFORE UPDATE ON supplier_payments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
