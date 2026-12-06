import { createFileRoute } from "@tanstack/react-router";
import { MessagesPanel } from "@/components/madastore/MessagesPanel";
import { ProtectedShell } from "@/components/madastore/ProtectedShell";
import { useAuth } from "@/lib/auth";
import { z } from "zod";

export const Route = createFileRoute("/conversation/$id")({
  validateSearch: (search: Record<string, unknown>): { product?: string } => {
    const product = z.string().uuid().safeParse(search["product"]);
    return product.success ? { product: product.data } : {};
  },
  head: () => ({ meta: [
    { title: "Conversation boutique — MADAO" },
    { name: "description", content: "Échangez directement avec une boutique." },
    { property: "og:title", content: "Conversation boutique — MADAO" },
    { property: "og:description", content: "Messagerie sécurisée de la marketplace." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ConversationPage,
});

function ConversationPage() {
  const { id } = Route.useParams();
  const { product } = Route.useSearch();
  const { user, role } = useAuth();
  if (!user || !role) return null;
  return <ProtectedShell expectedRole={role} title="Conversation"><MessagesPanel userId={user.id} initialConversationId={id} {...(product ? { productId: product } : {})} /></ProtectedShell>;
}