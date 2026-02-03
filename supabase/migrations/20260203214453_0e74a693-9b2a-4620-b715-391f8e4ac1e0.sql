-- Manual balance credit for deposit b6a474a7-192d-4712-a2fb-0b71e6d013e5
-- Received: 0.04985200 LTC, Fee (10%): 0.00498520 LTC, Net: 0.04486680 LTC
-- EUR value at ~€100/LTC = ~€4.49

-- Update wallet balance
UPDATE wallet_balances 
SET 
  balance_ltc = balance_ltc + 0.04486680,
  balance_ltc_deposited = balance_ltc_deposited + 0.04486680,
  updated_at = NOW()
WHERE user_id = '0af916bb-1c03-4173-a898-fd4274ae4a2b';

-- Create transaction record for net deposit (after 10% fee)
INSERT INTO transactions (user_id, type, amount_eur, amount_ltc, status, description)
VALUES (
  '0af916bb-1c03-4173-a898-fd4274ae4a2b',
  'deposit',
  4.49,
  0.04486680,
  'completed',
  'Einzahlung via Plisio: 0.04985200 LTC (nach 10% Gebühr: 0.04486680 LTC)'
);

-- Update deposit record to confirmed
UPDATE deposit_addresses
SET 
  status = 'confirmed',
  confirmations = 6,
  received_amount_crypto = 0.04985200,
  confirmed_at = NOW(),
  updated_at = NOW()
WHERE id = 'b6a474a7-192d-4712-a2fb-0b71e6d013e5';