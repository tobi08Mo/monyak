-- Restore Lkz050's LTC balance and remove pending withdrawal
-- The pending request from manual insert never got processed

-- Delete the pending manual withdrawal request
DELETE FROM withdrawal_requests 
WHERE id = 'c69c4e43-4702-4779-be43-6ba22850e26b';

-- Restore user's LTC balance
UPDATE wallet_balances
SET 
  balance_ltc = 0.14398497,
  updated_at = now()
WHERE user_id = 'de54c9e1-35bb-40d0-8ccb-a5defeb74148';