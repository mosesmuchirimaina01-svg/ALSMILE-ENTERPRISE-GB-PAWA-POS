-- Add batch and expiry tracking columns to products table
ALTER TABLE public.products 
ADD COLUMN IF NOT EXISTS batch_number TEXT,
ADD COLUMN IF NOT EXISTS expiry_date DATE,
ADD COLUMN IF NOT EXISTS manufacturing_date DATE,
ADD COLUMN IF NOT EXISTS barcode TEXT,
ADD COLUMN IF NOT EXISTS unit_of_measure TEXT DEFAULT 'piece',
ADD COLUMN IF NOT EXISTS weight DECIMAL(10,3),
ADD COLUMN IF NOT EXISTS category_name TEXT;

-- Create product_batches table for batch management
CREATE TABLE IF NOT EXISTS public.product_batches (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  batch_number TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0,
  manufacturing_date DATE,
  expiry_date DATE,
  cost_price DECIMAL(10,2),
  selling_price DECIMAL(10,2),
  supplier_id UUID REFERENCES public.suppliers(id),
  received_date TIMESTAMP WITH TIME ZONE DEFAULT now(),
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(product_id, batch_number, company_id)
);

-- Enable RLS on product_batches
ALTER TABLE public.product_batches ENABLE ROW LEVEL SECURITY;

-- RLS policies for product_batches
CREATE POLICY "Users can only access their company's batches" 
ON public.product_batches 
FOR ALL 
USING (company_id IN (SELECT company_id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Authorized users can manage batches" 
ON public.product_batches 
FOR ALL 
USING (
  (company_id = get_user_company_id()) AND 
  (get_user_role(auth.uid()) = ANY (ARRAY['admin'::user_role, 'manager'::user_role, 'supervisor'::user_role]))
);

-- Create expiry_alerts view for tracking expiring products
CREATE OR REPLACE VIEW public.expiring_products AS
SELECT 
  p.id,
  p.name,
  p.code,
  p.stock_quantity,
  p.expiry_date,
  p.batch_number,
  p.company_id,
  p.price,
  p.cost_price,
  CASE 
    WHEN p.expiry_date <= CURRENT_DATE THEN 'expired'
    WHEN p.expiry_date <= CURRENT_DATE + INTERVAL '7 days' THEN 'critical'
    WHEN p.expiry_date <= CURRENT_DATE + INTERVAL '30 days' THEN 'warning'
    ELSE 'ok'
  END as expiry_status,
  p.expiry_date - CURRENT_DATE as days_to_expiry
FROM products p
WHERE p.expiry_date IS NOT NULL AND p.is_active = true;

-- Create index for faster expiry date queries
CREATE INDEX IF NOT EXISTS idx_products_expiry_date ON products(expiry_date) WHERE expiry_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_products_batch_number ON products(batch_number) WHERE batch_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_product_batches_expiry ON product_batches(expiry_date) WHERE expiry_date IS NOT NULL;

-- Add trigger for updating updated_at on product_batches
CREATE TRIGGER update_product_batches_updated_at
BEFORE UPDATE ON public.product_batches
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();