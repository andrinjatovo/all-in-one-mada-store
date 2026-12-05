CREATE OR REPLACE FUNCTION public.public_storefront(_product_id uuid DEFAULT NULL, _vendor_id uuid DEFAULT NULL, _category uuid DEFAULT NULL, _q text DEFAULT NULL, _tab text DEFAULT 'pour_toi', _limit integer DEFAULT 24, _offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
WITH visible AS (
 SELECT p.id,p.vendor_id,p.category_id,p.title,p.description,p.price_mga,p.price_usdt,p.stock,p.images,p.variants,p.video_url,p.unit,p.discount_percent,p.promo_until,p.sold_count,p.rating_avg,p.rating_count,p.availability,p.preorder,p.advance_percent,p.attributes,p.created_at,p.view_count,p.click_count,
 CASE WHEN p.discount_percent > 0 AND (p.promo_until IS NULL OR p.promo_until > now()) THEN floor(p.price_mga*(100-p.discount_percent)/100.0)::bigint ELSE p.price_mga END AS final_price_mga
 FROM public.products p JOIN public.vendor_profiles v ON v.id=p.vendor_id
 WHERE p.is_active AND v.status='actif'
), paged AS (
 SELECT * FROM visible p WHERE (_vendor_id IS NULL OR p.vendor_id=_vendor_id) AND (_category IS NULL OR p.category_id=_category)
 AND (nullif(left(_q,200),'') IS NULL OR p.title ILIKE '%'||left(_q,200)||'%' OR p.description ILIKE '%'||left(_q,200)||'%')
 AND CASE _tab WHEN 'promos' THEN p.discount_percent>0 AND (p.promo_until IS NULL OR p.promo_until>now()) WHEN 'flash' THEN p.discount_percent>=20 AND p.promo_until>now() ELSE true END
 ORDER BY CASE WHEN _tab='nouveautes' THEN p.created_at END DESC, CASE WHEN _tab IN ('pour_toi','tendance','coupons') THEN p.sold_count END DESC,p.created_at DESC,p.id
 LIMIT greatest(1,least(coalesce(_limit,24),100)) OFFSET greatest(0,least(coalesce(_offset,0),100000))
)
SELECT jsonb_build_object(
 'products',coalesce((SELECT jsonb_agg(to_jsonb(p)) FROM paged p),'[]'::jsonb),
 'product',(SELECT to_jsonb(p) FROM visible p WHERE p.id=_product_id),
 'shop',(SELECT jsonb_build_object('id',v.id,'shop_name',v.shop_name,'logo_url',v.logo_url,'banner_url',v.banner_url,'description',v.description,'created_at',v.created_at,'rating_avg',v.rating_avg,'rating_count',v.rating_count) FROM public.vendor_profiles v WHERE v.status='actif' AND v.id=coalesce(_vendor_id,(SELECT vendor_id FROM visible WHERE id=_product_id))),
 'categories',coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'slug',c.slug,'icon',c.icon) ORDER BY c.name) FROM public.categories c),'[]'::jsonb)
);
$$;
REVOKE ALL ON FUNCTION public.public_storefront(uuid,uuid,uuid,text,text,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_storefront(uuid,uuid,uuid,text,text,integer,integer) TO anon,authenticated,service_role;
COMMENT ON FUNCTION public.public_storefront(uuid,uuid,uuid,text,text,integer,integer) IS 'Read-only allowlisted storefront projection. No customer data, vendor contacts or financial actions.';