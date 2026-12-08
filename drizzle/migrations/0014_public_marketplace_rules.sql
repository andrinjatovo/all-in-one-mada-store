CREATE OR REPLACE FUNCTION public.public_marketplace_rules()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object('commission_rate', commission_rate, 'max_advance_percent', max_advance_percent)
  FROM public.app_settings WHERE id = 1
$$;
REVOKE ALL ON FUNCTION public.public_marketplace_rules() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_marketplace_rules() TO anon, authenticated, service_role;