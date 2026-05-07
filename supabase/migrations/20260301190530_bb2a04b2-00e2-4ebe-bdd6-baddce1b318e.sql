-- Fix stock_adjustments INSERT policy: allow any authenticated company user 
-- (authorization is enforced at app level via the verification dialog)
DROP POLICY IF EXISTS "Authorized users can create stock adjustments in their company" ON public.stock_adjustments;
CREATE POLICY "Company users can create stock adjustments"
  ON public.stock_adjustments FOR INSERT TO authenticated
  WITH CHECK (company_id IN (
    SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()
  ));

-- Fix stock_movements INSERT policy similarly
DROP POLICY IF EXISTS "Authorized users can create stock movements in their company" ON public.stock_movements;
CREATE POLICY "Company users can create stock movements"
  ON public.stock_movements FOR INSERT TO authenticated
  WITH CHECK (company_id IN (
    SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()
  ));