
-- FIX 1: Recreate views with SECURITY INVOKER to respect RLS of querying user
DROP VIEW IF EXISTS public.user_addresses_safe;
CREATE VIEW public.user_addresses_safe
WITH (security_invoker = true)
AS
SELECT id, user_id, currency, address, is_active, created_at, updated_at
FROM public.user_addresses;

DROP VIEW IF EXISTS public.deposit_addresses_safe;
CREATE VIEW public.deposit_addresses_safe
WITH (security_invoker = true)
AS
SELECT id, user_id, currency, address, status, requested_amount_crypto,
       received_amount_crypto, required_confirmations, confirmations,
       expires_at, confirmed_at, created_at, updated_at, tx_hash,
       sweep_tx_hash, swept_amount, swept_at
FROM public.deposit_addresses;

-- FIX 2: Fix get_or_create_wallet_balance missing search_path
CREATE OR REPLACE FUNCTION public.get_or_create_wallet_balance(user_uuid uuid)
 RETURNS TABLE(balance_eur numeric, balance_btc numeric, balance_ltc numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT wb.balance_eur, wb.balance_btc, wb.balance_ltc
  FROM public.wallet_balances wb
  WHERE wb.user_id = user_uuid;
  
  IF NOT FOUND THEN
    INSERT INTO public.wallet_balances (user_id, balance_eur, balance_btc, balance_ltc)
    VALUES (user_uuid, 0.00, 0.00000000, 0.00000000);
    
    RETURN QUERY
    SELECT wb.balance_eur, wb.balance_btc, wb.balance_ltc
    FROM public.wallet_balances wb
    WHERE wb.user_id = user_uuid;
  END IF;
END;
$function$;

-- FIX 3: Fix update_seller_ratings missing search_path
CREATE OR REPLACE FUNCTION public.update_seller_ratings()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    INSERT INTO public.seller_ratings (seller_id, total_reviews, average_rating, total_rating_points)
    SELECT 
        COALESCE(NEW.seller_id, OLD.seller_id) as seller_id,
        COUNT(*) as total_reviews,
        ROUND(AVG(rating), 2) as average_rating,
        SUM(rating) as total_rating_points
    FROM public.reviews 
    WHERE seller_id = COALESCE(NEW.seller_id, OLD.seller_id)
    GROUP BY seller_id
    ON CONFLICT (seller_id) 
    DO UPDATE SET 
        total_reviews = EXCLUDED.total_reviews,
        average_rating = EXCLUDED.average_rating,
        total_rating_points = EXCLUDED.total_rating_points,
        updated_at = now();
    
    IF NOT FOUND AND OLD.seller_id IS NOT NULL THEN
        INSERT INTO public.seller_ratings (seller_id, total_reviews, average_rating, total_rating_points)
        VALUES (OLD.seller_id, 0, 0.00, 0)
        ON CONFLICT (seller_id) 
        DO UPDATE SET 
            total_reviews = 0,
            average_rating = 0.00,
            total_rating_points = 0,
            updated_at = now();
    END IF;
    
    RETURN COALESCE(NEW, OLD);
END;
$function$;

-- FIX 4: Fix update_order_status missing search_path
CREATE OR REPLACE FUNCTION public.update_order_status(order_uuid uuid, new_status order_status, tracking_num text DEFAULT NULL::text, tracking_link text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    order_seller_id UUID;
BEGIN
    SELECT DISTINCT p.seller_id INTO order_seller_id
    FROM public.order_items oi
    JOIN public.products p ON p.id = oi.product_id
    WHERE oi.order_id = order_uuid
    AND p.seller_id = auth.uid()
    LIMIT 1;
    
    IF order_seller_id IS NULL AND public.get_user_role(auth.uid()) != 'admin' THEN
        RETURN FALSE;
    END IF;
    
    UPDATE public.orders
    SET 
        order_status = new_status,
        tracking_number = COALESCE(tracking_num, tracking_number),
        tracking_url = COALESCE(tracking_link, tracking_url),
        status_updated_at = now(),
        status_updated_by = auth.uid()
    WHERE id = order_uuid;
    
    RETURN TRUE;
END;
$function$;
