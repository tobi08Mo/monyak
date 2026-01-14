
-- Create manual withdrawal request for Lkz050 (0.142 LTC after network fee)
-- User: de54c9e1-35bb-40d0-8ccb-a5defeb74148
-- Amount: 0.142 LTC (leaving 0.001 for network fee, plus ~1% platform fee)
-- Actual sendable: ~0.140 LTC after all fees

INSERT INTO withdrawal_requests (
  user_id,
  currency,
  amount_eur,
  amount_crypto,
  destination_address,
  fee_eur,
  status,
  notes
) VALUES (
  'de54c9e1-35bb-40d0-8ccb-a5defeb74148',
  'LTC',
  13.00,
  0.13000000,
  'LeJtJADJ45Wo4GN2uLvRYwwgFXdag3ABKy',
  1.14,
  'pending',
  'Manual max withdrawal by admin'
);

-- Deduct from user balance
UPDATE wallet_balances
SET 
  balance_ltc = balance_ltc - 0.14398497,
  updated_at = now()
WHERE user_id = 'de54c9e1-35bb-40d0-8ccb-a5defeb74148';
