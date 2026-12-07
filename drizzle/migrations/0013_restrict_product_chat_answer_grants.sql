REVOKE ALL ON public.product_chat_answers FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.product_chat_answers TO authenticated;
GRANT ALL ON public.product_chat_answers TO service_role;