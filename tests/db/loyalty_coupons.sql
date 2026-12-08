-- Run with test.coupon_client and test.coupon_vendor set to disposable client
-- and active vendor UUIDs. The client must have no orders/coupons. All changes
-- roll back, including successful payment scenarios, via the final exception.
DO $$
DECLARE
  c uuid := current_setting('test.coupon_client')::uuid;
  v uuid := current_setting('test.coupon_vendor')::uuid;
  p uuid := gen_random_uuid(); a uuid := gen_random_uuid(); o uuid;
  tx uuid; cp uuid; total bigint; pct smallint; n integer;
  log text := '';
BEGIN
  IF EXISTS (SELECT 1 FROM public.orders WHERE client_id=c)
     OR EXISTS (SELECT 1 FROM public.coupons WHERE user_id=c) THEN
    RAISE EXCEPTION 'FAIL: use a fresh disposable client';
  END IF;
  INSERT INTO public.products(id,vendor_id,title,price_mga,stock,is_active)
  VALUES(p,v,'Loyalty rollback fixture',100000,100,true);
  INSERT INTO public.addresses(id,user_id,full_name,phone,province,region,city,quartier,street,latitude,longitude)
  VALUES(a,c,'Test','0340000000','Antananarivo','Analamanga','Antananarivo','Test','Test',-18.9,47.5);
  INSERT INTO public.wallets(user_id,balance_mga) VALUES(c,10000000)
  ON CONFLICT(user_id) DO UPDATE SET balance_mga=10000000;
  PERFORM set_config('request.jwt.claims',json_build_object('sub',c,'role','authenticated')::text,true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  FOR i IN 1..400 LOOP PERFORM public.track_event('view',NULL,NULL,100000); END LOOP;
  IF public.grant_loyalty_coupons() <> 0 THEN RAISE EXCEPTION 'FAIL fake activity awards a coupon'; END IF;
  log:=log||'PASS 400 forged events award no coupon; ';

  o:=public.place_order_v3(p,1,'Test',a,0,NULL,NULL,NULL,NULL);
  IF public.grant_loyalty_coupons() <> 0 THEN RAISE EXCEPTION 'FAIL pending order awards a coupon'; END IF;
  log:=log||'PASS paid pending order excluded; ';
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims','{}',true);
  SELECT total_mga INTO total FROM public.orders WHERE id=o;
  IF total >= 500000 THEN RAISE EXCEPTION 'FAIL fixture requires shipping below 400000'; END IF;
  SELECT id INTO tx FROM public.wallet_transactions WHERE reference_id=o AND user_id=c AND type='achat';
  IF tx IS NULL THEN RAISE EXCEPTION 'FAIL real payment has no debit'; END IF;

  UPDATE public.orders SET status='annule' WHERE id=o;
  PERFORM set_config('request.jwt.claims',json_build_object('sub',c,'role','authenticated')::text,true);
  IF public.grant_loyalty_coupons() <> 0 THEN RAISE EXCEPTION 'FAIL cancelled order counted'; END IF;
  log:=log||'PASS cancelled order excluded; ';
  PERFORM set_config('request.jwt.claims','{}',true);
  UPDATE public.orders SET status='livre',vendor_acceptance='accepte',vendor_released=true WHERE id=o;
  PERFORM set_config('request.jwt.claims',json_build_object('sub',c,'role','authenticated')::text,true);
  IF public.grant_loyalty_coupons() <> 0 THEN RAISE EXCEPTION 'FAIL unconfirmed delivery counted'; END IF;
  log:=log||'PASS unconfirmed delivery excluded; ';
  PERFORM set_config('request.jwt.claims','{}',true);
  UPDATE public.orders SET buyer_confirmed_at=now() WHERE id=o;
  UPDATE public.wallet_transactions SET amount_mga=0 WHERE id=tx;
  PERFORM set_config('request.jwt.claims',json_build_object('sub',c,'role','authenticated')::text,true);
  IF public.grant_loyalty_coupons() <> 0 THEN RAISE EXCEPTION 'FAIL unpaid delivery counted'; END IF;
  log:=log||'PASS delivery without purchase debit excluded; ';
  PERFORM set_config('request.jwt.claims','{}',true);
  UPDATE public.wallet_transactions SET amount_mga=-total WHERE id=tx;
  UPDATE public.orders SET dispute_status='ouvert' WHERE id=o;
  PERFORM set_config('request.jwt.claims',json_build_object('sub',c,'role','authenticated')::text,true);
  IF public.grant_loyalty_coupons() <> 0 THEN RAISE EXCEPTION 'FAIL disputed order counted'; END IF;
  log:=log||'PASS open dispute excluded; ';
  PERFORM set_config('request.jwt.claims','{}',true);
  UPDATE public.orders SET dispute_status=NULL WHERE id=o;
  PERFORM set_config('request.jwt.claims',json_build_object('sub',c,'role','authenticated')::text,true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  n:=public.grant_loyalty_coupons();
  SELECT id,percent INTO cp,pct FROM public.coupons WHERE user_id=c;
  IF n<>1 OR pct<>2 THEN RAISE EXCEPTION 'FAIL expected 2 percent despite 400 events, got %',pct; END IF;
  log:=log||'PASS paid confirmed delivery grants 2 percent unaffected by forged events; ';
  IF NOT EXISTS (SELECT 1 FROM public.coupons WHERE id=cp AND expires_at=created_at+interval '14 days') THEN
    RAISE EXCEPTION 'FAIL 14-day validity changed';
  END IF;
  log:=log||'PASS validity remains 14 days; ';
  IF public.grant_loyalty_coupons()<>0 OR (SELECT count(*) FROM public.coupons WHERE user_id=c)<>1 THEN
    RAISE EXCEPTION 'FAIL repeated issuance duplicated coupon';
  END IF;
  log:=log||'PASS repeated request preserves existing active coupon; ';
  BEGIN
    INSERT INTO public.coupons(user_id,code,percent) VALUES(c,'FORGED',5);
    RAISE EXCEPTION 'FAIL client inserted a coupon directly';
  EXCEPTION WHEN insufficient_privilege THEN log:=log||'PASS direct client coupon creation denied; '; END;
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims','{}',true);
  UPDATE public.coupons SET used_at=now() WHERE id=cp;
  PERFORM set_config('request.jwt.claims',json_build_object('sub',c,'role','authenticated')::text,true);
  IF public.grant_loyalty_coupons()<>0 THEN RAISE EXCEPTION 'FAIL seven-day cooldown bypass'; END IF;
  log:=log||'PASS seven-day cooldown retained; ';
  PERFORM set_config('request.jwt.claims','{}',true);
  UPDATE public.coupons SET created_at=now()-interval '8 days' WHERE id=cp;
  UPDATE public.orders SET refunded_mga=total WHERE id=o;
  PERFORM set_config('request.jwt.claims',json_build_object('sub',c,'role','authenticated')::text,true);
  IF public.grant_loyalty_coupons()<>0 THEN RAISE EXCEPTION 'FAIL refunded purchase counted'; END IF;
  log:=log||'PASS full refund excluded; ';
  PERFORM set_config('request.jwt.claims','{}',true);
  UPDATE public.orders SET total_mga=1000000,refunded_mga=900000 WHERE id=o;
  UPDATE public.wallet_transactions SET amount_mga=-1000000 WHERE id=tx;
  PERFORM set_config('request.jwt.claims',json_build_object('sub',c,'role','authenticated')::text,true);
  IF public.grant_loyalty_coupons()<>1 THEN RAISE EXCEPTION 'FAIL eligible net purchase rejected'; END IF;
  SELECT id,percent INTO cp,pct FROM public.coupons WHERE user_id=c AND used_at IS NULL;
  IF pct<>2 THEN RAISE EXCEPTION 'FAIL discount ignores refunds, expected 2 got %',pct; END IF;
  log:=log||'PASS percentage uses net paid amount after partial refund; ';
  PERFORM set_config('request.jwt.claims','{}',true);
  UPDATE public.coupons SET used_at=now(),created_at=now()-interval '8 days' WHERE user_id=c;
  UPDATE public.orders SET total_mga=5000000,refunded_mga=0 WHERE id=o;
  UPDATE public.wallet_transactions SET amount_mga=-5000000 WHERE id=tx;
  PERFORM set_config('request.jwt.claims',json_build_object('sub',c,'role','authenticated')::text,true);
  IF public.grant_loyalty_coupons()<>1 THEN RAISE EXCEPTION 'FAIL high spend rejected'; END IF;
  SELECT percent INTO pct FROM public.coupons WHERE user_id=c AND used_at IS NULL;
  IF pct<>5 THEN RAISE EXCEPTION 'FAIL expected 5 percent cap, got %',pct; END IF;
  log:=log||'PASS percentage capped at 5; ';
  IF has_function_privilege('anon','public.grant_loyalty_coupons()','EXECUTE') THEN
    RAISE EXCEPTION 'FAIL guest can issue coupons';
  END IF;
  log:=log||'PASS guest issuance unavailable; ';
  RAISE EXCEPTION 'LOYALTY_TEST_RESULT %',log;
END $$;