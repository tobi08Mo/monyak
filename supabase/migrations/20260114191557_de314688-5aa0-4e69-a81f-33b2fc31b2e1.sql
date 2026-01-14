-- Create wallet_security entry for user Lkz050 with default limits
INSERT INTO wallet_security (user_id, withdrawal_limit_daily_eur, withdrawal_limit_monthly_eur)
VALUES ('de54c9e1-35bb-40d0-8ccb-a5defeb74148', 500.00, 5000.00)
ON CONFLICT (user_id) DO NOTHING;

-- Also ensure ALL users have wallet_security entries by running a one-time migration
INSERT INTO wallet_security (user_id, withdrawal_limit_daily_eur, withdrawal_limit_monthly_eur)
SELECT p.user_id, 500.00, 5000.00
FROM profiles p
WHERE NOT EXISTS (
  SELECT 1 FROM wallet_security ws WHERE ws.user_id = p.user_id
);