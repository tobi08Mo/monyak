
-- Set Banditaus44 balance to 6.25 EUR and reset Glazex balance to 0
UPDATE public.wallet_balances
SET balance_ltc = 0.08769812 + 0.01383515,
    balance_eur = 0,
    updated_at = now()
WHERE user_id = '7cc23e3d-e5e3-41b7-82d0-d4a07b36bf60';

UPDATE public.wallet_balances
SET balance_ltc = 0,
    balance_eur = 6.25,
    updated_at = now()
WHERE user_id = 'b26754bf-9403-4fee-8066-379f0bceb43b';
