
-- Drop existing restrictive RLS policies on mpesa_modem_settings
DROP POLICY IF EXISTS "Company admins can manage modem settings" ON public.mpesa_modem_settings;
DROP POLICY IF EXISTS "Company users can view modem settings" ON public.mpesa_modem_settings;

-- Create new PERMISSIVE RLS policies
CREATE POLICY "Company admins can manage modem settings"
ON public.mpesa_modem_settings
FOR ALL
TO authenticated
USING (company_id IN (
  SELECT profiles.company_id FROM profiles
  WHERE profiles.user_id = auth.uid()
  AND profiles.role = ANY (ARRAY['admin'::user_role, 'super_admin'::user_role])
))
WITH CHECK (company_id IN (
  SELECT profiles.company_id FROM profiles
  WHERE profiles.user_id = auth.uid()
  AND profiles.role = ANY (ARRAY['admin'::user_role, 'super_admin'::user_role])
));

CREATE POLICY "Company users can view modem settings"
ON public.mpesa_modem_settings
FOR SELECT
TO authenticated
USING (company_id IN (
  SELECT profiles.company_id FROM profiles
  WHERE profiles.user_id = auth.uid()
));
