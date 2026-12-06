import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { chatProductSchema, productAnswer, productQuestions, questionKey } from "./product-questions";

export const readProductQuestions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ conversationId: z.string().uuid(), productId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: conversation } = await context.supabase.from("conversations").select("client_id,vendor_id").eq("id", data.conversationId).single();
    if (!conversation || conversation.client_id !== context.userId) throw new Error("Questions réservées au Client de cette conversation.");
    const { data: product } = await context.supabase.from("products").select("id,vendor_id,title,price_mga,stock,unit,availability,discount_percent,promo_until,variants,attributes,preorder").eq("id", data.productId).eq("vendor_id", conversation.vendor_id).eq("is_active", true).single();
    if (!product) throw new Error("Produit indisponible dans cette boutique.");
    const parsed = chatProductSchema.parse(product);
    return { title: parsed.title, questions: productQuestions(parsed) };
  });

export const askProductQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ conversationId: z.string().uuid(), productId: z.string().uuid(), key: questionKey, requestId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: conversation } = await context.supabase.from("conversations").select("client_id,vendor_id").eq("id", data.conversationId).single();
    if (!conversation || conversation.client_id !== context.userId) throw new Error("Questions réservées au Client de cette conversation.");
    const { data: product } = await context.supabase.from("products").select("id,vendor_id,title,price_mga,stock,unit,availability,discount_percent,promo_until,variants,attributes,preorder").eq("id", data.productId).eq("vendor_id", conversation.vendor_id).eq("is_active", true).single();
    if (!product) throw new Error("Produit indisponible dans cette boutique.");
    const parsed = chatProductSchema.parse(product);
    const question = productQuestions(parsed).find(q => q.key === data.key);
    if (!question) throw new Error("Question non disponible pour ce produit.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: saved, error } = await supabaseAdmin.rpc("save_product_chat_answer", {
      _conversation_id: data.conversationId, _product_id: data.productId, _client_id: context.userId,
      _request_id: data.requestId, _title: parsed.title, _key: data.key, _question: question.label, _answer: productAnswer(parsed, data.key),
    });
    if (error) throw new Error("La réponse n’a pas pu être enregistrée. Réessayez.");
    return saved;
  });