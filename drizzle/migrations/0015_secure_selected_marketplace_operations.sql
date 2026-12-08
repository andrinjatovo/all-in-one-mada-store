ALTER POLICY "tmsg sender insert" ON public.ticket_messages WITH CHECK (sender_id=auth.uid() AND (NOT is_admin OR public.has_role(auth.uid(),'admin')) AND EXISTS (SELECT 1 FROM public.tickets t WHERE t.id=ticket_id AND (t.user_id=auth.uid() OR public.has_role(auth.uid(),'admin'))));

CREATE OR REPLACE FUNCTION public.guard_vendor_approval() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF current_user IN ('authenticated','anon') AND NOT public.has_role(auth.uid(),'admin') THEN
  IF TG_OP='INSERT' AND NEW.status <> 'en_attente' THEN RAISE EXCEPTION 'Approbation administrateur requise'; END IF;
  IF TG_OP='UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN RAISE EXCEPTION 'Approbation administrateur requise'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_vendor_approval() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER vendor_approval_guard BEFORE INSERT OR UPDATE ON public.vendor_profiles FOR EACH ROW EXECUTE FUNCTION public.guard_vendor_approval();
REVOKE EXECUTE ON FUNCTION public.hide_old_client_orders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hide_old_client_orders() TO service_role;

CREATE TABLE public.product_daily_interactions (
 user_id uuid NOT NULL, product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('view','click')), day date NOT NULL DEFAULT CURRENT_DATE,
 PRIMARY KEY(user_id,product_id,kind,day)
);
GRANT ALL ON public.product_daily_interactions TO service_role;
ALTER TABLE public.product_daily_interactions ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.record_product_interaction(_product_id uuid,_kind text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _n int;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;
 IF _kind NOT IN ('view','click') THEN RAISE EXCEPTION 'invalid interaction'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.products p JOIN public.vendor_profiles v ON v.id=p.vendor_id WHERE p.id=_product_id AND p.is_active AND v.status='actif') THEN RAISE EXCEPTION 'product not available'; END IF;
 INSERT INTO public.product_daily_interactions(user_id,product_id,kind) VALUES(auth.uid(),_product_id,_kind) ON CONFLICT DO NOTHING;
 GET DIAGNOSTICS _n=ROW_COUNT;
 IF _n=1 THEN
  UPDATE public.products SET view_count=view_count+CASE WHEN _kind='view' THEN 1 ELSE 0 END, click_count=click_count+CASE WHEN _kind='click' THEN 1 ELSE 0 END WHERE id=_product_id;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.record_product_interaction(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_product_interaction(uuid,text) TO service_role;
CREATE OR REPLACE FUNCTION public.increment_product_view(_product_id uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT public.record_product_interaction(_product_id,'view'); $$;
CREATE OR REPLACE FUNCTION public.increment_product_click(_product_id uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT public.record_product_interaction(_product_id,'click'); $$;

ALTER TABLE public.orders ADD COLUMN checkout_transaction_id bigint;
CREATE OR REPLACE FUNCTION public.stamp_checkout_transaction() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN NEW.checkout_transaction_id:=pg_current_xact_id()::text::bigint; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.stamp_checkout_transaction() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER orders_checkout_transaction BEFORE INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION public.stamp_checkout_transaction();
CREATE OR REPLACE FUNCTION public.secure_order_shipping(_vendor_id uuid,_address_id uuid) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _fee bigint;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;
 IF _address_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.addresses WHERE id=_address_id AND user_id=auth.uid()) THEN RAISE EXCEPTION 'Adresse invalide'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.vendor_profiles WHERE id=_vendor_id AND status='actif') THEN RAISE EXCEPTION 'Boutique indisponible'; END IF;
 PERFORM 1 FROM public.wallets WHERE user_id=auth.uid() FOR UPDATE;
 _fee:=(public.vendor_zone_fee(_vendor_id,_address_id)->>'fee_mga')::bigint;
 IF _fee IS NULL OR _fee<0 THEN RAISE EXCEPTION 'Tarif de livraison invalide'; END IF;
 IF EXISTS(SELECT 1 FROM public.orders WHERE client_id=auth.uid() AND vendor_id=_vendor_id AND address_id=_address_id AND checkout_transaction_id=pg_current_xact_id()::text::bigint AND status='paye') THEN RETURN 0; END IF;
 RETURN _fee;
END $$;
REVOKE ALL ON FUNCTION public.secure_order_shipping(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.secure_order_shipping(uuid,uuid) TO service_role;

DO $$
DECLARE _sig text; _def text; _needle text; _injection text;
BEGIN
 FOREACH _sig IN ARRAY ARRAY['public.place_order(uuid,integer,text,uuid,bigint,double precision,integer,integer)','public.place_order_v3(uuid,integer,text,uuid,bigint,double precision,integer,integer,uuid)','public.pay_price_offer(uuid,text,uuid,bigint,double precision,integer,integer)'] LOOP
  _def:=pg_get_functiondef(_sig::regprocedure);
  IF _sig LIKE 'public.pay_price_offer%' THEN
   _needle:='  _items := _f.unit_price_mga * _f.quantity;';
   _injection:='  _delivery_fee := public.secure_order_shipping(_p.vendor_id, _address_id);';
  ELSE
   _needle:='  _items_total := _unit * _quantity;';
   _injection:='  IF _quantity IS NULL OR _quantity < 1 THEN RAISE EXCEPTION ''invalid quantity''; END IF; ' || E'\n' || '  _delivery_fee := public.secure_order_shipping(_p.vendor_id, _address_id);';
  END IF;
  IF strpos(_def,_needle)=0 THEN RAISE EXCEPTION 'Unexpected function definition: %',_sig; END IF;
  EXECUTE replace(_def,_needle,_injection||E'\n'||_needle);
 END LOOP;
END $$;
-- This obsolete address-less payment entry is unused by the app and cannot validate delivery.
REVOKE EXECUTE ON FUNCTION public.place_order(uuid,integer,text) FROM PUBLIC,anon,authenticated;
COMMENT ON FUNCTION public.place_order(uuid,integer,text) IS 'DEPRECATED: use address-validated payment functions';

CREATE OR REPLACE FUNCTION public.checkout_cart(_lines jsonb,_address_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _line jsonb; _id uuid; _results jsonb:='[]'::jsonb; _index int:=0; _message text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;
 IF jsonb_typeof(_lines) IS DISTINCT FROM 'array' OR jsonb_array_length(_lines)<1 OR jsonb_array_length(_lines)>100 THEN RAISE EXCEPTION 'invalid cart'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.addresses WHERE id=_address_id AND user_id=auth.uid()) THEN RAISE EXCEPTION 'Adresse invalide'; END IF;
 PERFORM 1 FROM public.wallets WHERE user_id=auth.uid() FOR UPDATE;
 FOR _line IN SELECT jsonb_array_elements(_lines) LOOP
  BEGIN
   _id:=public.place_order_v3((_line->>'product_id')::uuid,(_line->>'quantity')::integer,left(_line->>'address',4000),_address_id,0,NULL,2,5,(_line->>'coupon_id')::uuid);
   _results:=_results||jsonb_build_array(jsonb_build_object('index',_index,'order_id',_id));
  EXCEPTION WHEN OTHERS THEN
   _message:=CASE WHEN SQLERRM LIKE '%insufficient balance%' THEN 'insufficient balance' WHEN SQLERRM LIKE '%insufficient stock%' THEN 'insufficient stock' ELSE 'Commande impossible. Vérifiez le produit, le coupon et la livraison.' END;
   _results:=_results||jsonb_build_array(jsonb_build_object('index',_index,'error',_message));
  END;
  _index:=_index+1;
 END LOOP;
 RETURN _results;
END $$;
REVOKE ALL ON FUNCTION public.checkout_cart(jsonb,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.checkout_cart(jsonb,uuid) TO authenticated,service_role;