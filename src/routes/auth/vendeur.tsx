import { createFileRoute } from "@tanstack/react-router";
import { Store } from "lucide-react";
import { AuthCard } from "@/components/madastore/AuthCard";

export const Route = createFileRoute("/auth/vendeur")({
  head: () => ({ meta: [{ title: "Connexion Vendeur — MADAO" }, { name: "description", content: "Connectez-vous ou créez votre compte vendeur MADAO." }, { property: "og:title", content: "Connexion Vendeur — MADAO" }, { property: "og:description", content: "Connectez-vous ou créez votre compte vendeur MADAO." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" } ] }),
  component: () => (
    <AuthCard
      variant="vendeur"
      title="Espace Vendeur"
      subtitle="Vendez et gagnez de l'argent"
      accent="green"
      icon={<Store className="h-6 w-6" />}
    />
  ),
});
