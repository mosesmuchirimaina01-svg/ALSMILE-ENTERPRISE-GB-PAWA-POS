
-- Employees table
CREATE TABLE public.employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  employee_code text NOT NULL,
  full_name text NOT NULL,
  phone text,
  national_id text,
  job_title text,
  department text,
  salary_type text NOT NULL DEFAULT 'monthly' CHECK (salary_type IN ('monthly','daily','commission','hybrid')),
  basic_salary numeric(12,2) NOT NULL DEFAULT 0,
  commission_percentage numeric(5,2) DEFAULT 0,
  date_employed date DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  assigned_branch text,
  notes text,
  linked_profile_id uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id, employee_code)
);

ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company users can view employees"
  ON public.employees FOR SELECT
  USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid()));

CREATE POLICY "Managers can manage employees"
  ON public.employees FOR ALL
  USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid() AND p.role IN ('admin','manager','super_admin')));

-- Payroll records table
CREATE TABLE public.payroll_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  pay_period_start date NOT NULL,
  pay_period_end date NOT NULL,
  basic_salary numeric(12,2) NOT NULL DEFAULT 0,
  commission_earned numeric(12,2) DEFAULT 0,
  bonus numeric(12,2) DEFAULT 0,
  advance_deduction numeric(12,2) DEFAULT 0,
  other_deductions numeric(12,2) DEFAULT 0,
  net_salary numeric(12,2) NOT NULL DEFAULT 0,
  payment_method text DEFAULT 'cash' CHECK (payment_method IN ('cash','mpesa','bank_transfer')),
  payment_date date,
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','approved','paid')),
  paid_by uuid REFERENCES public.profiles(id),
  approved_by uuid REFERENCES public.profiles(id),
  approved_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payroll_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company users can view payroll"
  ON public.payroll_records FOR SELECT
  USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid()));

CREATE POLICY "Managers can manage payroll"
  ON public.payroll_records FOR ALL
  USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid() AND p.role IN ('admin','manager','super_admin')));

-- Employee advances table
CREATE TABLE public.employee_advances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL,
  date_issued date NOT NULL DEFAULT CURRENT_DATE,
  reason text,
  repayment_plan text,
  remaining_balance numeric(12,2) NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','repaid','written_off')),
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.employee_advances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company users can view advances"
  ON public.employee_advances FOR SELECT
  USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid()));

CREATE POLICY "Managers can manage advances"
  ON public.employee_advances FOR ALL
  USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid() AND p.role IN ('admin','manager','super_admin')));

-- Attendance records table
CREATE TABLE public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  date date NOT NULL DEFAULT CURRENT_DATE,
  time_in timestamptz,
  time_out timestamptz,
  hours_worked numeric(5,2) DEFAULT 0,
  overtime_hours numeric(5,2) DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id, employee_id, date)
);

ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company users can view attendance"
  ON public.attendance_records FOR SELECT
  USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid()));

CREATE POLICY "Managers can manage attendance"
  ON public.attendance_records FOR ALL
  USING (company_id IN (SELECT p.company_id FROM profiles p WHERE p.user_id = auth.uid() AND p.role IN ('admin','manager','super_admin')));

-- Auto-generate employee code function
CREATE OR REPLACE FUNCTION public.generate_employee_code()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  next_num integer;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING(employee_code FROM 4) AS integer)), 0) + 1
  INTO next_num
  FROM employees
  WHERE company_id = NEW.company_id;
  
  NEW.employee_code := 'EMP' || LPAD(next_num::text, 4, '0');
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_employee_code
  BEFORE INSERT ON public.employees
  FOR EACH ROW
  WHEN (NEW.employee_code IS NULL OR NEW.employee_code = '')
  EXECUTE FUNCTION public.generate_employee_code();

-- Updated_at triggers
CREATE TRIGGER update_employees_updated_at BEFORE UPDATE ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_payroll_records_updated_at BEFORE UPDATE ON public.payroll_records
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_employee_advances_updated_at BEFORE UPDATE ON public.employee_advances
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_attendance_records_updated_at BEFORE UPDATE ON public.attendance_records
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
