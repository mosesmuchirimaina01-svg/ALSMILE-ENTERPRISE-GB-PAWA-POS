-- EOD submissions table for cashier shortage/variance reports
CREATE TABLE public.eod_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id),
  shift_id uuid REFERENCES public.shifts(id),
  cashier_id uuid REFERENCES public.profiles(id) NOT NULL,
  submission_date date NOT NULL DEFAULT CURRENT_DATE,
  expected_cash numeric NOT NULL DEFAULT 0,
  actual_cash numeric NOT NULL DEFAULT 0,
  cash_sales numeric NOT NULL DEFAULT 0,
  mpesa_sales numeric NOT NULL DEFAULT 0,
  bank_sales numeric NOT NULL DEFAULT 0,
  credit_sales numeric NOT NULL DEFAULT 0,
  total_sales numeric NOT NULL DEFAULT 0,
  total_expenses numeric NOT NULL DEFAULT 0,
  shortage numeric NOT NULL DEFAULT 0,
  excess numeric NOT NULL DEFAULT 0,
  variance_reason text,
  status text NOT NULL DEFAULT 'pending', -- pending, approved, rejected
  approved_by uuid REFERENCES public.profiles(id),
  approved_at timestamp with time zone,
  approval_notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.eod_submissions ENABLE ROW LEVEL SECURITY;

-- Cashiers can create and view their own submissions
CREATE POLICY "Cashiers can create their own submissions"
ON public.eod_submissions FOR INSERT
WITH CHECK (company_id = get_user_company_id() AND cashier_id IN (
  SELECT id FROM profiles WHERE user_id = auth.uid()
));

CREATE POLICY "Users can view company submissions"
ON public.eod_submissions FOR SELECT
USING (company_id = get_user_company_id());

-- Managers/Admins can update (approve/reject)
CREATE POLICY "Managers can update submissions"
ON public.eod_submissions FOR UPDATE
USING (company_id = get_user_company_id() AND get_user_role(auth.uid()) = ANY(ARRAY['admin'::user_role, 'manager'::user_role, 'supervisor'::user_role]));

-- Add payments received table for customer account payments
CREATE TABLE public.customer_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id),
  customer_name text NOT NULL,
  amount numeric NOT NULL,
  payment_method text NOT NULL DEFAULT 'cash',
  reference_number text,
  received_by uuid REFERENCES public.profiles(id) NOT NULL,
  shift_id uuid REFERENCES public.shifts(id),
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.customer_payments ENABLE ROW LEVEL SECURITY;

-- RLS policies for customer payments
CREATE POLICY "Users can view company payments"
ON public.customer_payments FOR SELECT
USING (company_id = get_user_company_id());

CREATE POLICY "Cashiers can create payments"
ON public.customer_payments FOR INSERT
WITH CHECK (company_id = get_user_company_id());

-- Credit sales tracking
CREATE TABLE public.credit_sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id),
  sale_id uuid REFERENCES public.sales(id),
  customer_name text NOT NULL,
  customer_phone text,
  amount numeric NOT NULL,
  amount_paid numeric NOT NULL DEFAULT 0,
  balance numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending', -- pending, partial, paid
  due_date date,
  created_by uuid REFERENCES public.profiles(id) NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.credit_sales ENABLE ROW LEVEL SECURITY;

-- RLS policies for credit sales
CREATE POLICY "Users can view company credit sales"
ON public.credit_sales FOR SELECT
USING (company_id = get_user_company_id());

CREATE POLICY "Cashiers can create credit sales"
ON public.credit_sales FOR INSERT
WITH CHECK (company_id = get_user_company_id());

CREATE POLICY "Users can update credit sales"
ON public.credit_sales FOR UPDATE
USING (company_id = get_user_company_id());

-- Add trigger for updating timestamps
CREATE TRIGGER update_eod_submissions_updated_at
BEFORE UPDATE ON public.eod_submissions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_credit_sales_updated_at
BEFORE UPDATE ON public.credit_sales
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();