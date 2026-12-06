CREATE TABLE public.product_chat_answers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
 product_id uuid NOT NULL REFERENCES public.products(id),
 client_id uuid NOT NULL,
 request_id uuid NOT NULL UNIQUE,
 product_title text NOT NULL,
 question_key text NOT NULL,
 question text NOT NULL,
 answer text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.product_chat_answers TO authenticated;
GRANT ALL ON public.product_chat_answers TO service_role;
ALTER TABLE public.product_chat_answers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Conversation parties read automatic answers" ON public.product_chat_answers FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = conversation_id AND auth.uid() IN (c.client_id,c.vendor_id)));
CREATE INDEX product_chat_answers_conversation_time ON public.product_chat_answers(conversation_id,created_at);
CREATE FUNCTION public.get_product_chat_answers(_conversation_id uuid) RETURNS SETOF public.product_chat_answers LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$ SELECT * FROM public.product_chat_answers WHERE conversation_id = _conversation_id ORDER BY created_at $$;
REVOKE ALL ON FUNCTION public.get_product_chat_answers(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_product_chat_answers(uuid) TO authenticated,service_role;
CREATE FUNCTION public.save_product_chat_answer(_conversation_id uuid,_product_id uuid,_client_id uuid,_request_id uuid,_title text,_key text,_question text,_answer text) RETURNS public.product_chat_answers LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE result public.product_chat_answers;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.conversations c JOIN public.products p ON p.vendor_id=c.vendor_id WHERE c.id=_conversation_id AND c.client_id=_client_id AND p.id=_product_id AND p.is_active) THEN RAISE EXCEPTION 'Invalid product conversation'; END IF;
 INSERT INTO public.product_chat_answers(conversation_id,product_id,client_id,request_id,product_title,question_key,question,answer) VALUES(_conversation_id,_product_id,_client_id,_request_id,_title,_key,_question,_answer) ON CONFLICT(request_id) DO NOTHING RETURNING * INTO result;
 IF result.id IS NULL THEN SELECT * INTO result FROM public.product_chat_answers WHERE request_id=_request_id AND conversation_id=_conversation_id AND client_id=_client_id AND product_id=_product_id; END IF;
 IF result.id IS NULL THEN RAISE EXCEPTION 'Invalid request'; END IF;
 UPDATE public.conversations SET last_message_at=now() WHERE id=_conversation_id;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.save_product_chat_answer(uuid,uuid,uuid,uuid,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_product_chat_answer(uuid,uuid,uuid,uuid,text,text,text,text) TO service_role;