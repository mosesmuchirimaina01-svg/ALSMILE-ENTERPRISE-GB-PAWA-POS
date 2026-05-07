
-- Add subscription_start_date to companies
ALTER TABLE public.companies 
ADD COLUMN IF NOT EXISTS subscription_start_date date DEFAULT CURRENT_DATE;

-- Backfill existing companies
UPDATE public.companies SET subscription_start_date = created_at::date WHERE subscription_start_date IS NULL;

-- Create closed_months table for month close feature
CREATE TABLE IF NOT EXISTS public.closed_months (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  month_year text NOT NULL, -- format: YYYY-MM
  closed_by uuid NOT NULL,
  closed_at timestamptz NOT NULL DEFAULT now(),
  notes text,
  UNIQUE(company_id, month_year)
);

ALTER TABLE public.closed_months ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company admins can close months"
ON public.closed_months
FOR INSERT
TO authenticated
WITH CHECK (company_id IN (
  SELECT p.company_id FROM profiles p
  WHERE p.user_id = auth.uid()
  AND p.role IN ('admin', 'manager', 'super_admin')
));

CREATE POLICY "Company users can view closed months"
ON public.closed_months
FOR SELECT
TO authenticated
USING (company_id IN (
  SELECT p.company_id FROM profiles p
  WHERE p.user_id = auth.uid()
));

CREATE POLICY "Super admins can manage closed months"
ON public.closed_months
FOR ALL
TO authenticated
USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'super_admin')
);
