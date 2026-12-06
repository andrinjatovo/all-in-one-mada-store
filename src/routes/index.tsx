import { createFileRoute } from "@tanstack/react-router";
import { Hero } from "@/components/madastore/Hero";
import { Footer } from "@/components/madastore/Footer";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MADAO — Marketplace 100% Malagasy 🇲🇬" },
      {
        name: "description",
        content:
          "Achetez et vendez facilement à Madagascar. Marketplace nouvelle génération : rapide, sécurisée, accessible partout.",
      },
      { property: "og:title", content: "MADAO — Marketplace 100% Malagasy" },
      {
        property: "og:description",
        content: "La marketplace nouvelle génération 100% Malagasy. Rapide • Sécurisé • Accessible.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="min-h-screen bg-background">
      <Hero />
      <Footer />
    </main>
  );
}
