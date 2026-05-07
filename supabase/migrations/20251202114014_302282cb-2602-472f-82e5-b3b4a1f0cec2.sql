-- Create company_settings table to store module visibility and access controls
CREATE TABLE IF NOT EXISTS public.company_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  settings JSONB NOT NULL DEFAULT '{
    "modules": {
      "backoffice": true,
      "inventory": true,
      "adjustments": true,
      "orders": true,
      "supplier": true,
      "priceChange": true,
      "stockMovement": true,
      "addStock": true,
      "reports": true,
      "analytics": true,
      "users": true
    }
  }'::jsonb,
  updated_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(company_id)
);

-- Enable RLS
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;

-- Allow admins to manage settings for their company
CREATE POLICY "Admins can manage company settings"
ON public.company_settings
FOR ALL
USING (
  company_id = get_user_company_id() 
  AND get_user_role(auth.uid()) = 'admin'
);

-- Allow all users to view their company settings
CREATE POLICY "Users can view their company settings"
ON public.company_settings
FOR SELECT
USING (company_id = get_user_company_id());

-- Create index for faster lookups
CREATE INDEX idx_company_settings_company_id ON public.company_settings(company_id);

-- Add updated_at trigger
CREATE TRIGGER update_company_settings_updated_at
BEFORE UPDATE ON public.company_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();