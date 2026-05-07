
-- 1. Fix profiles id_number unique constraint: make it per-company instead of global
DROP INDEX IF EXISTS profiles_id_number_unique;
CREATE UNIQUE INDEX profiles_company_id_number_unique ON public.profiles (company_id, id_number) WHERE (id_number IS NOT NULL AND id_number != '');

-- 2. Fix invoices RLS: allow all authenticated company users to INSERT (cashiers need to create orders)
DROP POLICY IF EXISTS "Users can manage invoices in their company" ON public.invoices;
DROP POLICY IF EXISTS "Users can only access their company's invoices" ON public.invoices;

-- SELECT: all company users can view
CREATE POLICY "Company users can view invoices"
ON public.invoices FOR SELECT
TO authenticated
USING (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

-- INSERT: all authenticated company users
CREATE POLICY "Company users can create invoices"
ON public.invoices FOR INSERT
TO authenticated
WITH CHECK (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

-- UPDATE: admin/manager/supervisor only
CREATE POLICY "Managers can update invoices"
ON public.invoices FOR UPDATE
TO authenticated
USING (company_id = get_user_company_id() AND get_user_role_from_table(auth.uid()) = ANY (ARRAY['admin'::user_role, 'manager'::user_role, 'supervisor'::user_role]));

-- DELETE: admin/manager only
CREATE POLICY "Managers can delete invoices"
ON public.invoices FOR DELETE
TO authenticated
USING (company_id = get_user_company_id() AND get_user_role_from_table(auth.uid()) = ANY (ARRAY['admin'::user_role, 'manager'::user_role]));

-- 3. Fix stock_adjustments RLS: the ALL policy blocks inserts because it has no WITH CHECK
DROP POLICY IF EXISTS "Users can only access their company's stock adjustments" ON public.stock_adjustments;
DROP POLICY IF EXISTS "Company users can create stock adjustments" ON public.stock_adjustments;
DROP POLICY IF EXISTS "Users can view stock adjustments from their company" ON public.stock_adjustments;

-- SELECT
CREATE POLICY "Company users can view stock adjustments"
ON public.stock_adjustments FOR SELECT
TO authenticated
USING (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

-- INSERT: all authenticated company users
CREATE POLICY "Company users can insert stock adjustments"
ON public.stock_adjustments FOR INSERT
TO authenticated
WITH CHECK (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

-- UPDATE
CREATE POLICY "Company users can update stock adjustments"
ON public.stock_adjustments FOR UPDATE
TO authenticated
USING (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

-- 4. Fix stock_movements RLS similarly
DROP POLICY IF EXISTS "Users can only access their company's stock movements" ON public.stock_movements;
DROP POLICY IF EXISTS "Company users can create stock movements" ON public.stock_movements;
DROP POLICY IF EXISTS "Users can view stock movements from their company" ON public.stock_movements;

CREATE POLICY "Company users can view stock movements"
ON public.stock_movements FOR SELECT
TO authenticated
USING (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

CREATE POLICY "Company users can insert stock movements"
ON public.stock_movements FOR INSERT
TO authenticated
WITH CHECK (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

CREATE POLICY "Company users can update stock movements"
ON public.stock_movements FOR UPDATE
TO authenticated
USING (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

-- 5. Fix invoice_items RLS: replace problematic ALL policies
DROP POLICY IF EXISTS "Users can manage invoice items" ON public.invoice_items;
DROP POLICY IF EXISTS "Users can only access their company's invoice items" ON public.invoice_items;
DROP POLICY IF EXISTS "Users can view invoice items for accessible invoices" ON public.invoice_items;

CREATE POLICY "Company users can view invoice items"
ON public.invoice_items FOR SELECT
TO authenticated
USING (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

CREATE POLICY "Company users can insert invoice items"
ON public.invoice_items FOR INSERT
TO authenticated
WITH CHECK (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));

CREATE POLICY "Company users can update invoice items"
ON public.invoice_items FOR UPDATE
TO authenticated
USING (company_id IN (SELECT profiles.company_id FROM profiles WHERE profiles.user_id = auth.uid()));
