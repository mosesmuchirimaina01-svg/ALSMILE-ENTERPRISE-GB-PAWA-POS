-- Fix invoices_created_by_fkey: change from auth.users(id) to profiles(id)
ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS invoices_created_by_fkey;
ALTER TABLE public.invoices ADD CONSTRAINT invoices_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id);

-- Fix invoice_number unique constraint: make it per-company instead of global
ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS invoices_invoice_number_key;
CREATE UNIQUE INDEX IF NOT EXISTS invoices_invoice_number_company_unique ON public.invoices (invoice_number, company_id);