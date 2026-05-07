-- Fix security definer view issue by recreating with SECURITY INVOKER
DROP VIEW IF EXISTS public.expiring_products;

CREATE VIEW public.expiring_products 
WITH (security_invoker = true)
AS
SELECT 
  p.id,
  p.name,
  p.code,
  p.stock_quantity,
  p.expiry_date,
  p.batch_number,
  p.company_id,
  p.price,
  p.cost_price,
  CASE 
    WHEN p.expiry_date <= CURRENT_DATE THEN 'expired'
    WHEN p.expiry_date <= CURRENT_DATE + INTERVAL '7 days' THEN 'critical'
    WHEN p.expiry_date <= CURRENT_DATE + INTERVAL '30 days' THEN 'warning'
    ELSE 'ok'
  END as expiry_status,
  p.expiry_date - CURRENT_DATE as days_to_expiry
FROM products p
WHERE p.expiry_date IS NOT NULL AND p.is_active = true;