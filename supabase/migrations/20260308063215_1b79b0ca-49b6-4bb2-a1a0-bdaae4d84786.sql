
-- Create company_kra_integration table
CREATE TABLE public.company_kra_integration (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  kra_pin text NOT NULL,
  branch_id text NOT NULL,
  device_id text NOT NULL,
  api_username text NOT NULL,
  api_password text NOT NULL,
  client_id text NOT NULL,
  client_secret text NOT NULL,
  encryption_key text NOT NULL,
  environment text NOT NULL DEFAULT 'sandbox',
  status text NOT NULL DEFAULT 'disconnected',
  last_test_at timestamptz,
  last_test_result text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id)
);

-- Enable RLS
ALTER TABLE public.company_kra_integration ENABLE ROW LEVEL SECURITY;

-- SELECT: company admins/managers can view
CREATE POLICY "Company admins can view KRA integration"
ON public.company_kra_integration FOR SELECT
TO authenticated
USING (company_id IN (
  SELECT profiles.company_id FROM profiles
  WHERE profiles.user_id = auth.uid()
    AND profiles.role = ANY(ARRAY['admin'::user_role, 'super_admin'::user_role, 'manager'::user_role])
));

-- INSERT: admin/super_admin only
CREATE POLICY "Admins can create KRA integration"
ON public.company_kra_integration FOR INSERT
TO authenticated
WITH CHECK (company_id IN (
  SELECT profiles.company_id FROM profiles
  WHERE profiles.user_id = auth.uid()
    AND profiles.role = ANY(ARRAY['admin'::user_role, 'super_admin'::user_role])
));

-- UPDATE: admin/super_admin only
CREATE POLICY "Admins can update KRA integration"
ON public.company_kra_integration FOR UPDATE
TO authenticated
USING (company_id IN (
  SELECT profiles.company_id FROM profiles
  WHERE profiles.user_id = auth.uid()
    AND profiles.role = ANY(ARRAY['admin'::user_role, 'super_admin'::user_role])
));

-- DELETE: super_admin only
CREATE POLICY "Super admins can delete KRA integration"
ON public.company_kra_integration FOR DELETE
TO authenticated
USING (company_id IN (
  SELECT profiles.company_id FROM profiles
  WHERE profiles.user_id = auth.uid()
    AND profiles.role = 'super_admin'::user_role
));

-- Add trigger for updated_at
CREATE TRIGGER update_kra_integration_updated_at
  BEFORE UPDATE ON public.company_kra_integration
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
