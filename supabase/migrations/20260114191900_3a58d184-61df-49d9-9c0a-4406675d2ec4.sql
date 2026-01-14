-- Fix check_withdrawal_limits(): resolve ambiguous column reference to amount_eur
-- (parameter name amount_eur conflicts with withdrawal_requests.amount_eur)

CREATE OR REPLACE FUNCTION public.check_withdrawal_limits(user_uuid uuid, amount_eur numeric)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  daily_limit NUMERIC;
  monthly_limit NUMERIC;
  daily_spent NUMERIC;
  monthly_spent NUMERIC;
BEGIN
  -- Get user limits
  SELECT ws.withdrawal_limit_daily_eur, ws.withdrawal_limit_monthly_eur
  INTO daily_limit, monthly_limit
  FROM public.wallet_security ws
  WHERE ws.user_id = user_uuid;

  -- If no security settings exist, create defaults
  IF NOT FOUND THEN
    INSERT INTO public.wallet_security (user_id) VALUES (user_uuid);
    daily_limit := 500.00;
    monthly_limit := 5000.00;
  END IF;

  -- Calculate daily spent (qualify column names to avoid ambiguity)
  SELECT COALESCE(SUM(wr.amount_eur), 0)
  INTO daily_spent
  FROM public.withdrawal_requests wr
  WHERE wr.user_id = user_uuid
    AND wr.status IN ('pending', 'processing', 'completed')
    AND wr.created_at >= CURRENT_DATE;

  -- Calculate monthly spent
  SELECT COALESCE(SUM(wr.amount_eur), 0)
  INTO monthly_spent
  FROM public.withdrawal_requests wr
  WHERE wr.user_id = user_uuid
    AND wr.status IN ('pending', 'processing', 'completed')
    AND wr.created_at >= DATE_TRUNC('month', CURRENT_DATE);

  -- Check limits
  RETURN (daily_spent + amount_eur <= daily_limit)
     AND (monthly_spent + amount_eur <= monthly_limit);
END;
$$;