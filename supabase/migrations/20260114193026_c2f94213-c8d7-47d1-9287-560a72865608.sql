-- Set minimum LTC withdrawal amount to 10 EUR
UPDATE public.withdrawal_fees 
SET min_amount_eur = 10.00, updated_at = now() 
WHERE currency = 'LTC';