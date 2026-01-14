
-- Remove all withdrawal fees (set to 0)
UPDATE public.withdrawal_fees 
SET 
  base_fee_eur = 0,
  percentage_fee = 0,
  network_fee_crypto = 0,
  updated_at = now();
