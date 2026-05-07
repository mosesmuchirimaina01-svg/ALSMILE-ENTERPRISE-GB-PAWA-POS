-- Add branding fields to companies table
ALTER TABLE public.companies 
ADD COLUMN IF NOT EXISTS pin_number TEXT,
ADD COLUMN IF NOT EXISTS customer_service_phone TEXT,
ADD COLUMN IF NOT EXISTS logo_url TEXT,
ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'KES',
ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'Africa/Nairobi',
ADD COLUMN IF NOT EXISTS tax_rate NUMERIC(5,2) DEFAULT 16.00,
ADD COLUMN IF NOT EXISTS maintenance_mode BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS grace_period_days INTEGER DEFAULT 7,
ADD COLUMN IF NOT EXISTS trial_ends_at DATE;

-- Create audit_logs table for system-wide tracking
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
  user_id UUID NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  old_values JSONB,
  new_values JSONB,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on audit_logs
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Super admins can view all audit logs, others can view only their company logs
CREATE POLICY "Super admins can view all audit logs"
ON public.audit_logs
FOR SELECT
USING (get_user_role(auth.uid()) = 'super_admin');

CREATE POLICY "Company users can view their company audit logs"
ON public.audit_logs
FOR SELECT
USING (company_id = get_user_company_id());

-- Super admins can insert audit logs
CREATE POLICY "Authenticated users can create audit logs"
ON public.audit_logs
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Create system_announcements table
CREATE TABLE IF NOT EXISTS public.system_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  announcement_type TEXT NOT NULL DEFAULT 'info',
  target_type TEXT NOT NULL DEFAULT 'all',
  target_company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT true,
  created_by UUID NOT NULL,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on system_announcements
ALTER TABLE public.system_announcements ENABLE ROW LEVEL SECURITY;

-- Everyone can view active announcements for their company or system-wide
CREATE POLICY "Users can view relevant announcements"
ON public.system_announcements
FOR SELECT
USING (
  is_active = true 
  AND (
    target_type = 'all' 
    OR (target_type = 'company' AND target_company_id = get_user_company_id())
    OR get_user_role(auth.uid()) = 'super_admin'
  )
);

-- Super admins can manage all announcements
CREATE POLICY "Super admins can manage announcements"
ON public.system_announcements
FOR ALL
USING (get_user_role(auth.uid()) = 'super_admin');

-- Create approval_workflows table
CREATE TABLE IF NOT EXISTS public.approval_workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  workflow_type TEXT NOT NULL,
  requires_approval BOOLEAN DEFAULT true,
  approver_roles TEXT[] DEFAULT ARRAY['admin', 'manager'],
  min_amount NUMERIC(10,2),
  max_amount NUMERIC(10,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on approval_workflows
ALTER TABLE public.approval_workflows ENABLE ROW LEVEL SECURITY;

-- Company admins can manage their workflows
CREATE POLICY "Admins can manage company workflows"
ON public.approval_workflows
FOR ALL
USING (
  company_id = get_user_company_id() 
  AND get_user_role(auth.uid()) IN ('admin', 'super_admin')
);

-- Users can view their company workflows
CREATE POLICY "Users can view company workflows"
ON public.approval_workflows
FOR SELECT
USING (company_id = get_user_company_id());

-- Create pending_approvals table
CREATE TABLE IF NOT EXISTS public.pending_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  workflow_id UUID REFERENCES approval_workflows(id) ON DELETE CASCADE,
  approval_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  entity_data JSONB NOT NULL,
  requested_by UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  review_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on pending_approvals
ALTER TABLE public.pending_approvals ENABLE ROW LEVEL SECURITY;

-- Users can view pending approvals
CREATE POLICY "Users can view company pending approvals"
ON public.pending_approvals
FOR SELECT
USING (company_id = get_user_company_id());

-- Users can create pending approvals
CREATE POLICY "Users can create pending approvals"
ON public.pending_approvals
FOR INSERT
WITH CHECK (company_id = get_user_company_id());

-- Approvers can update pending approvals
CREATE POLICY "Approvers can update pending approvals"
ON public.pending_approvals
FOR UPDATE
USING (
  company_id = get_user_company_id() 
  AND get_user_role(auth.uid()) IN ('admin', 'manager', 'supervisor', 'super_admin')
);

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_audit_logs_company_id ON public.audit_logs(company_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pending_approvals_status ON public.pending_approvals(status);
CREATE INDEX IF NOT EXISTS idx_system_announcements_active ON public.system_announcements(is_active, target_type);