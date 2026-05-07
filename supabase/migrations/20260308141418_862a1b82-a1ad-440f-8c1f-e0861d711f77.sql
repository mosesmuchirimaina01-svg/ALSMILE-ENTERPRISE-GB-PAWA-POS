-- Add new fields to loyalty_settings for comprehensive configuration
ALTER TABLE public.loyalty_settings 
ADD COLUMN IF NOT EXISTS max_redemption_per_transaction integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS points_expiry_days integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS allow_partial_redemption boolean DEFAULT true;

-- Add index for better query performance on loyalty_transactions
CREATE INDEX IF NOT EXISTS idx_loyalty_transactions_member_company 
ON public.loyalty_transactions(member_id, company_id);

CREATE INDEX IF NOT EXISTS idx_loyalty_members_company_phone 
ON public.loyalty_members(company_id, phone_number);