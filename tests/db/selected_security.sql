-- Security regression scenarios. All data is rolled back by the final exception.
DO $$
DECLARE
 c uuid := '195acc1a-c65a-4d5a-b7b3-1dba5212afeb';
 other_user uuid := '2cee32d3-6ec6-4e63-bfa7-2b82fe57bc9e';
 v uuid := 'cc7a85f4-03dd-4a33-9252-c5a503e4b204';
 p uuid := gen_random_uuid(); a uuid := gen_random_uuid(); foreign_a uuid := gen_random_uuid();
 t uuid := gen_random_uuid(); conv uuid; offer uuid := gen_random_uuid(); o uuid;
 before_count bigint; after_count bigint; before_balance bigint; after_balance bigint; result jsonb; log text := '';
BEGIN
 UPDATE public.vendor_profiles SET status='actif',shipping_base_mga=5000,shipping_zones='[{"province":"Antananarivo","fee_mga":7000}]' WHERE id=v;
 INSERT INTO public.products(id,vendor_id,title,price_mga,stock,is_active) VALUES(p,v,'Security rollback fixture',100000,100,true);
 INSERT INTO public.addresses(id,user_id,full_name,phone,province,region,city,quartier,street,latitude,longitude)
 VALUES(a,c,'Test','0340000000','Antananarivo','Analamanga','Antananarivo','Test','Test',-18.9,47.5),
 (foreign_a,other_user,'Other','0340000001','Antananarivo','Analamanga','Antananarivo','Test','Test',-18.9,47.5);
 INSERT INTO public.wallets(user_id,balance_mga) VALUES(c,10000000) ON CONFLICT(user_id) DO UPDATE SET balance_mga=10000000;
 DELETE FROM public.coupons WHERE user_id=c;
 INSERT INTO public.tickets(id,user_id,subject,category) VALUES(t,c,'Security fixture','autre');
 SELECT id INTO conv FROM public.conversations WHERE client_id=c AND vendor_id=v LIMIT 1;
 IF conv IS NULL THEN INSERT INTO public.conversations(client_id,vendor_id) VALUES(c,v) RETURNING id INTO conv; END IF;
 INSERT INTO public.price_offers(id,conversation_id,product_id,vendor_id,client_id,proposed_by,quantity,public_unit_price_mga,unit_price_mga,status,expires_at)
 VALUES(offer,conv,p,v,c,v,1,100000,100000,'accepte',now()+interval '1 day');
 PERFORM set_config('request.jwt.claims',json_build_object('sub',c,'role','authenticated')::text,true);
 INSERT INTO public.vendor_profiles(id,shop_name,phone,status) VALUES(c,'Test candidate','0340000000','en_attente') ON CONFLICT(id) DO UPDATE SET status='en_attente';
 BEGIN
 EXECUTE 'SET LOCAL ROLE authenticated'; INSERT INTO public.ticket_messages(ticket_id,sender_id,content,is_admin) VALUES(t,c,'Forged support',true);
 RAISE EXCEPTION 'FAIL support label cannot be forged: operation accepted';
 EXCEPTION WHEN OTHERS THEN
 log:=log||CASE WHEN SQLERRM LIKE '%row-level security%' THEN 'PASS support label cannot be forged' ELSE 'FAIL support label cannot be forged: '||SQLERRM END||'; ';
 END;
 EXECUTE 'RESET ROLE';
 BEGIN
 EXECUTE 'SET LOCAL ROLE authenticated'; INSERT INTO public.ticket_messages(ticket_id,sender_id,content,is_admin) VALUES(t,c,'Normal message',false);
 RAISE EXCEPTION 'PASS normal ticket message works';
 EXCEPTION WHEN OTHERS THEN log:=log||SQLERRM||'; '; END;
 EXECUTE 'RESET ROLE';
 BEGIN
 EXECUTE 'SET LOCAL ROLE authenticated'; UPDATE public.vendor_profiles SET status='actif' WHERE id=c;
 RAISE EXCEPTION 'FAIL seller cannot self-approve by update: operation accepted';
 EXCEPTION WHEN OTHERS THEN
 log:=log||CASE WHEN SQLERRM LIKE '%Approbation administrateur requise%' THEN 'PASS seller cannot self-approve by update' ELSE 'FAIL seller cannot self-approve by update: '||SQLERRM END||'; ';
 END;
 EXECUTE 'RESET ROLE';
 BEGIN
 DELETE FROM public.vendor_profiles WHERE id=c; EXECUTE 'SET LOCAL ROLE authenticated'; INSERT INTO public.vendor_profiles(id,shop_name,phone,status) VALUES(c,'Forged shop','0340000000','actif');
 RAISE EXCEPTION 'FAIL seller cannot self-approve by insert: operation accepted';
 EXCEPTION WHEN OTHERS THEN
 log:=log||CASE WHEN SQLERRM LIKE '%Approbation administrateur requise%' THEN 'PASS seller cannot self-approve by insert' ELSE 'FAIL seller cannot self-approve by insert: '||SQLERRM END||'; ';
 END;
 EXECUTE 'RESET ROLE';
 BEGIN
 EXECUTE 'SET LOCAL ROLE authenticated'; PERFORM public.hide_old_client_orders();
 RAISE EXCEPTION 'FAIL global order hiding unavailable to clients: operation accepted';
 EXCEPTION WHEN OTHERS THEN
 log:=log||CASE WHEN SQLERRM LIKE '%permission denied%' THEN 'PASS global order hiding unavailable to clients' ELSE 'FAIL global order hiding unavailable to clients: '||SQLERRM END||'; ';
 END;
 EXECUTE 'RESET ROLE';
 BEGIN
 SELECT view_count INTO before_count FROM public.products WHERE id=p; EXECUTE 'SET LOCAL ROLE authenticated'; PERFORM public.increment_product_view(p); PERFORM public.increment_product_view(p); EXECUTE 'RESET ROLE'; SELECT view_count INTO after_count FROM public.products WHERE id=p; IF after_count-before_count<>1 THEN RAISE EXCEPTION 'FAIL view dedup: %',after_count-before_count; END IF;
 RAISE EXCEPTION 'PASS view counted once despite repetition';
 EXCEPTION WHEN OTHERS THEN log:=log||SQLERRM||'; '; END;
 EXECUTE 'RESET ROLE';
 BEGIN
 SELECT click_count INTO before_count FROM public.products WHERE id=p; EXECUTE 'SET LOCAL ROLE authenticated'; PERFORM public.increment_product_click(p); PERFORM public.increment_product_click(p); EXECUTE 'RESET ROLE'; SELECT click_count INTO after_count FROM public.products WHERE id=p; IF after_count-before_count<>1 THEN RAISE EXCEPTION 'FAIL click dedup: %',after_count-before_count; END IF;
 RAISE EXCEPTION 'PASS click counted once despite repetition';
 EXCEPTION WHEN OTHERS THEN log:=log||SQLERRM||'; '; END;
 EXECUTE 'RESET ROLE';
 BEGIN
 EXECUTE 'SET LOCAL ROLE authenticated'; PERFORM public.place_order(p,1,'Test',foreign_a,0,NULL,NULL,NULL);
 RAISE EXCEPTION 'FAIL place_order rejects another person address: operation accepted';
 EXCEPTION WHEN OTHERS THEN
 log:=log||CASE WHEN SQLERRM LIKE '%Adresse invalide%' THEN 'PASS place_order rejects another person address' ELSE 'FAIL place_order rejects another person address: '||SQLERRM END||'; ';
 END;
 EXECUTE 'RESET ROLE';
 BEGIN
 EXECUTE 'SET LOCAL ROLE authenticated'; PERFORM public.place_order_v3(p,1,'Test',foreign_a,0,NULL,NULL,NULL,NULL);
 RAISE EXCEPTION 'FAIL place_order_v3 rejects another person address: operation accepted';
 EXCEPTION WHEN OTHERS THEN
 log:=log||CASE WHEN SQLERRM LIKE '%Adresse invalide%' THEN 'PASS place_order_v3 rejects another person address' ELSE 'FAIL place_order_v3 rejects another person address: '||SQLERRM END||'; ';
 END;
 EXECUTE 'RESET ROLE';
 BEGIN
 SELECT balance_mga INTO before_balance FROM public.wallets WHERE user_id=c; EXECUTE 'SET LOCAL ROLE authenticated'; o:=public.place_order(p,1,'Test',a,-100000,NULL,NULL,NULL); EXECUTE 'RESET ROLE'; SELECT balance_mga INTO after_balance FROM public.wallets WHERE user_id=c; IF (SELECT delivery_fee_mga FROM public.orders WHERE id=o)<>7000 OR before_balance-after_balance<>107000 THEN RAISE EXCEPTION 'FAIL place_order fee or wallet'; END IF;
 RAISE EXCEPTION 'PASS place_order uses 7000 seller fee';
 EXCEPTION WHEN OTHERS THEN log:=log||SQLERRM||'; '; END;
 EXECUTE 'RESET ROLE';
 BEGIN
 SELECT balance_mga INTO before_balance FROM public.wallets WHERE user_id=c; EXECUTE 'SET LOCAL ROLE authenticated'; o:=public.place_order_v3(p,1,'Test',a,0,NULL,NULL,NULL,NULL); EXECUTE 'RESET ROLE'; SELECT balance_mga INTO after_balance FROM public.wallets WHERE user_id=c; IF (SELECT delivery_fee_mga FROM public.orders WHERE id=o)<>7000 OR before_balance-after_balance<>107000 THEN RAISE EXCEPTION 'FAIL place_order_v3 fee or wallet'; END IF;
 RAISE EXCEPTION 'PASS place_order_v3 uses 7000 seller fee';
 EXCEPTION WHEN OTHERS THEN log:=log||SQLERRM||'; '; END;
 EXECUTE 'RESET ROLE';
 BEGIN
 SELECT balance_mga INTO before_balance FROM public.wallets WHERE user_id=c; EXECUTE 'SET LOCAL ROLE authenticated'; o:=public.pay_price_offer(offer,'Test',a,1,NULL,NULL,NULL); EXECUTE 'RESET ROLE'; SELECT balance_mga INTO after_balance FROM public.wallets WHERE user_id=c; IF (SELECT delivery_fee_mga FROM public.orders WHERE id=o)<>7000 OR before_balance-after_balance<>107000 THEN RAISE EXCEPTION 'FAIL pay_price_offer fee or wallet'; END IF;
 RAISE EXCEPTION 'PASS pay_price_offer uses 7000 seller fee';
 EXCEPTION WHEN OTHERS THEN log:=log||SQLERRM||'; '; END;
 EXECUTE 'RESET ROLE';
 BEGIN
 EXECUTE 'SET LOCAL ROLE authenticated'; result:=public.checkout_cart(jsonb_build_array(jsonb_build_object('product_id',p,'quantity',1,'address','Test'),jsonb_build_object('product_id',p,'quantity',1,'address','Test')),a); EXECUTE 'RESET ROLE'; IF jsonb_array_length(result)<>2 OR result->0->>'order_id' IS NULL OR result->1->>'order_id' IS NULL THEN RAISE EXCEPTION 'FAIL batch payment: %',result; END IF; IF (SELECT sum(delivery_fee_mga) FROM public.orders WHERE id IN ((result->0->>'order_id')::uuid,(result->1->>'order_id')::uuid))<>7000 THEN RAISE EXCEPTION 'FAIL duplicate shipping charge'; END IF;
 RAISE EXCEPTION 'PASS batch shipping once per vendor';
 EXCEPTION WHEN OTHERS THEN log:=log||SQLERRM||'; '; END;
 EXECUTE 'RESET ROLE';
 BEGIN
 EXECUTE 'SET LOCAL ROLE authenticated'; PERFORM public.place_order_v3(p,1,'Test',NULL,0,NULL,NULL,NULL,NULL);
 RAISE EXCEPTION 'FAIL missing address cannot bypass shipping: operation accepted';
 EXCEPTION WHEN OTHERS THEN
 log:=log||CASE WHEN SQLERRM LIKE '%Adresse invalide%' THEN 'PASS missing address cannot bypass shipping' ELSE 'FAIL missing address cannot bypass shipping: '||SQLERRM END||'; ';
 END;
 EXECUTE 'RESET ROLE';
 BEGIN
 IF has_function_privilege('authenticated','public.place_order(uuid,integer,text)','EXECUTE') THEN
   RAISE EXCEPTION 'FAIL legacy addressless payment available';
 END IF;
 RAISE EXCEPTION 'PASS legacy addressless payment unavailable';
 EXCEPTION WHEN OTHERS THEN log:=log||SQLERRM||'; '; END;
 EXECUTE 'RESET ROLE';
 BEGIN
 o:=public.place_order_v3(p,1,'Test',a,0,NULL,NULL,NULL,NULL); BEGIN EXECUTE 'SET LOCAL ROLE authenticated'; UPDATE public.orders SET checkout_transaction_id=1 WHERE id=o; RAISE EXCEPTION 'FAIL stamp was changed'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%Modification interdite%' AND SQLERRM NOT LIKE '%permission%' AND SQLERRM NOT LIKE '%direct%' THEN RAISE; END IF; END;
 RAISE EXCEPTION 'PASS transaction stamp cannot be modified';
 EXCEPTION WHEN OTHERS THEN log:=log||SQLERRM||'; '; END;
 EXECUTE 'RESET ROLE';
 RAISE EXCEPTION 'SECURITY_TEST_RESULT %',log;
END $$;
