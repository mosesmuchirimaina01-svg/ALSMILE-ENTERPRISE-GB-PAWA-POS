-- Update RLS policies to allow super_admin full access to all tables

-- Profiles: Allow super_admin to manage all profiles
DROP POLICY IF EXISTS "Users can view all active profiles" ON public.profiles;
CREATE POLICY "Users can view all active profiles" ON public.profiles
FOR SELECT USING (
  is_active = true OR get_user_role(auth.uid()) = 'super_admin'
);

DROP POLICY IF EXISTS "Admins can insert profiles" ON public.profiles;
CREATE POLICY "Admins can insert profiles" ON public.profiles
FOR INSERT WITH CHECK (
  get_user_role(auth.uid()) = 'admin' OR get_user_role(auth.uid()) = 'super_admin'
);

DROP POLICY IF EXISTS "Admins can update profiles" ON public.profiles;
CREATE POLICY "Admins can update profiles" ON public.profiles
FOR UPDATE USING (
  get_user_role(auth.uid()) = 'admin' OR get_user_role(auth.uid()) = 'super_admin'
);

-- Companies: Allow super_admin to manage all companies
DROP POLICY IF EXISTS "Everyone can view active companies" ON public.companies;
CREATE POLICY "Everyone can view active companies" ON public.companies
FOR SELECT USING (
  (is_active = true AND status = 'active') OR get_user_role(auth.uid()) = 'super_admin'
);

DROP POLICY IF EXISTS "System admins can manage companies" ON public.companies;
CREATE POLICY "System admins can manage companies" ON public.companies
FOR ALL USING (
  get_user_role(auth.uid()) = 'admin' OR get_user_role(auth.uid()) = 'super_admin'
);

-- Products: Allow super_admin full access
DROP POLICY IF EXISTS "Admins and managers can manage products in their company" ON public.products;
CREATE POLICY "Admins and managers can manage products in their company" ON public.products
FOR ALL USING (
  (company_id = get_user_company_id() AND get_user_role(auth.uid()) IN ('admin', 'manager'))
  OR get_user_role(auth.uid()) = 'super_admin'
);

DROP POLICY IF EXISTS "Users can view products from their company" ON public.products;
CREATE POLICY "Users can view products from their company" ON public.products
FOR SELECT USING (
  (company_id = get_user_company_id() AND is_active = true)
  OR get_user_role(auth.uid()) = 'super_admin'
);

-- Sales: Allow super_admin full access
DROP POLICY IF EXISTS "Cashiers can create sales in their company" ON public.sales;
CREATE POLICY "Cashiers can create sales in their company" ON public.sales
FOR INSERT WITH CHECK (
  (company_id = get_user_company_id() AND cashier_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()))
  OR get_user_role(auth.uid()) = 'super_admin'
);

DROP POLICY IF EXISTS "Users can view sales from their company" ON public.sales;
CREATE POLICY "Users can view sales from their company" ON public.sales
FOR SELECT USING (
  (company_id = get_user_company_id() AND (
    cashier_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR get_user_role(auth.uid()) IN ('admin', 'manager', 'supervisor')
  ))
  OR get_user_role(auth.uid()) = 'super_admin'
);

-- Shifts: Allow super_admin full access
DROP POLICY IF EXISTS "Users can manage shifts in their company" ON public.shifts;
CREATE POLICY "Users can manage shifts in their company" ON public.shifts
FOR ALL USING (
  (company_id = get_user_company_id() AND (
    cashier_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR get_user_role(auth.uid()) IN ('admin', 'manager', 'supervisor')
  ))
  OR get_user_role(auth.uid()) = 'super_admin'
);

-- Suppliers: Allow super_admin full access
DROP POLICY IF EXISTS "Admins and managers can manage suppliers in their company" ON public.suppliers;
CREATE POLICY "Admins and managers can manage suppliers in their company" ON public.suppliers
FOR ALL USING (
  (company_id = get_user_company_id() AND get_user_role(auth.uid()) IN ('admin', 'manager'))
  OR get_user_role(auth.uid()) = 'super_admin'
);

DROP POLICY IF EXISTS "Users can view suppliers from their company" ON public.suppliers;
CREATE POLICY "Users can view suppliers from their company" ON public.suppliers
FOR SELECT USING (
  (company_id = get_user_company_id() AND is_active = true)
  OR get_user_role(auth.uid()) = 'super_admin'
);

-- Categories: Allow super_admin full access
DROP POLICY IF EXISTS "Admins and managers can manage categories in their company" ON public.categories;
CREATE POLICY "Admins and managers can manage categories in their company" ON public.categories
FOR ALL USING (
  (company_id = get_user_company_id() AND get_user_role(auth.uid()) IN ('admin', 'manager'))
  OR get_user_role(auth.uid()) = 'super_admin'
);

DROP POLICY IF EXISTS "Users can view categories from their company" ON public.categories;
CREATE POLICY "Users can view categories from their company" ON public.categories
FOR SELECT USING (
  (company_id = get_user_company_id() AND is_active = true)
  OR get_user_role(auth.uid()) = 'super_admin'
);

-- User roles: Allow super_admin to manage all
DROP POLICY IF EXISTS "Admins can manage all user roles" ON public.user_roles;
CREATE POLICY "Admins can manage all user roles" ON public.user_roles
FOR ALL USING (
  has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'super_admin')
);

-- User permissions: Allow super_admin to manage all
DROP POLICY IF EXISTS "Admins can manage all permissions" ON public.user_permissions;
CREATE POLICY "Admins can manage all permissions" ON public.user_permissions
FOR ALL USING (
  has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'super_admin')
);

-- Update has_role function to handle super_admin (super_admin has all roles)
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role user_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT exists (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
  OR exists (
    SELECT 1 
    FROM public.user_roles 
    WHERE user_id = _user_id 
      AND role = 'super_admin'
  )
$$;