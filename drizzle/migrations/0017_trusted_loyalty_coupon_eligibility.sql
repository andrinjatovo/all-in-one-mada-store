CREATE OR REPLACE FUNCTION public.grant_loyalty_coupons()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _orders bigint; _spent numeric; _pct smallint;
  _cat uuid; _prod uuid; _last timestamptz;
BEGIN
  IF _uid IS NULL THEN RETURN 0; END IF;
  -- Serialize issuance for this user before checking active coupons/cooldown.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('loyalty:' || _uid::text, 0));
  IF EXISTS (SELECT 1 FROM public.coupons WHERE user_id=_uid AND used_at IS NULL AND expires_at > now()) THEN
    RETURN 0;
  END IF;
  SELECT max(created_at) INTO _last FROM public.coupons WHERE user_id=_uid;
  IF _last IS NOT NULL AND _last > now() - interval '7 days' THEN RETURN 0; END IF;

  -- Financial eligibility and value derive solely from protected server records.
  SELECT count(*), COALESCE(sum(o.total_mga - o.refunded_mga), 0)
    INTO _orders, _spent
    FROM public.orders o
   WHERE o.client_id = _uid
     AND o.status = 'livre'
     AND o.buyer_confirmed_at IS NOT NULL
     AND o.vendor_acceptance = 'accepte'
     AND o.vendor_released
     AND o.dispute_status IS DISTINCT FROM 'ouvert'
     AND o.total_mga > o.refunded_mga
     AND EXISTS (
       SELECT 1 FROM public.wallet_transactions tx
        WHERE tx.user_id = _uid AND tx.reference_id = o.id
          AND tx.type = 'achat' AND tx.amount_mga <= -o.total_mga
     );
  IF _orders < 1 THEN RETURN 0; END IF;
  _pct := LEAST(5::numeric, GREATEST(1::numeric,
            1 + _orders + floor(_spent / 500000)))::smallint;

  -- Activity remains recommendation-only; it cannot grant or increase a discount.
  SELECT e.product_id INTO _prod
    FROM public.user_events e
    JOIN public.products p ON p.id = e.product_id AND p.is_active AND p.stock > 0
   WHERE e.user_id=_uid AND e.product_id IS NOT NULL
     AND e.created_at > now() - interval '45 days'
     AND NOT EXISTS (SELECT 1 FROM public.orders o WHERE o.client_id=_uid AND o.product_id=e.product_id)
   GROUP BY e.product_id
   ORDER BY count(*) DESC, sum(COALESCE(e.dwell_ms,0)) DESC
   LIMIT 1;
  IF _prod IS NULL THEN
    SELECT category_id INTO _cat FROM public.user_events
     WHERE user_id=_uid AND category_id IS NOT NULL AND created_at > now() - interval '60 days'
     GROUP BY category_id ORDER BY count(*) DESC LIMIT 1;
  END IF;

  INSERT INTO public.coupons (user_id, code, percent, product_id, category_id, reason, expires_at)
  VALUES (_uid, 'AIO-' || upper(substring(md5(gen_random_uuid()::text) from 1 for 7)),
          _pct, _prod, _cat,
          'Fidélité : ' || _orders || ' achat(s) livré(s) et confirmé(s)',
          now() + interval '14 days');
  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (_uid, 'Coupon fidélité 🎫',
          'Vous avez gagné -' || _pct || '% sur vos produits préférés.', '/client');
  RETURN 1;
END;
$$;
REVOKE ALL ON FUNCTION public.grant_loyalty_coupons() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grant_loyalty_coupons() TO authenticated, service_role;