import { createFileRoute } from "@tanstack/react-router";
import { ShoppingBag } from "lucide-react";
import { AuthCard } from "@/components/madastore/AuthCard";

export const Route = createFileRoute("/auth/client")({
  head: () => ({ meta: [{ title: "Connexion Client — MADAO" }, { name: "description", content: "Connectez-vous ou créez votre compte client MADAO." }, { property: "og:title", content: "Connexion Client — MADAO" }, { property: "og:description", content: "Connectez-vous ou créez votre compte client MADAO." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" } ] }),
  component: () => (
    <AuthCard
      variant="client"
      title="Espace Client"
      subtitle="Achetez facilement vos produits"
      accent="red"
      icon={<ShoppingBag className="h-6 w-6" />}
    />
  ),
});
