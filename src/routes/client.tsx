import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ProtectedShell } from "@/components/madastore/ProtectedShell";
import { TabNav } from "@/components/madastore/TabNav";
import { MarketplaceFeed } from "@/components/madastore/MarketplaceFeed";
import { WalletPanel } from "@/components/madastore/WalletPanel";
import { OrdersList } from "@/components/madastore/OrdersList";
import { MessagesPanel } from "@/components/madastore/MessagesPanel";
import { ProfilePanel } from "@/components/madastore/ProfilePanel";
import { useAuth } from "@/lib/auth";
import { ShoppingBag, Wallet, Package, MessageCircle, User } from "lucide-react";
import { BrandLogo } from "@/components/madastore/BrandLogo";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/client")({ head: () => ({ meta: [{ title: "Espace Client — MADAO" }, { name: "description", content: "Vos produits, commandes, messages et portefeuille MADAO." }, { property: "og:title", content: "Espace Client — MADAO" }, { property: "og:description", content: "Vos produits, commandes, messages et portefeuille MADAO." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" } ] }), component: ClientPage });

const TABS = [
  { id: "shop", label: "Shop", icon: <ShoppingBag className="h-5 w-5" /> },
  { id: "wallet", label: "Wallet", icon: <Wallet className="h-5 w-5" /> },
  { id: "orders", label: "Commandes", icon: <Package className="h-5 w-5" /> },
  { id: "messages", label: "Chat", icon: <MessageCircle className="h-5 w-5" /> },
  { id: "profile", label: "Profil", icon: <User className="h-5 w-5" /> },
];

function ClientPage() {
  const [tab, setTab] = useState("shop");
  const { user } = useAuth();

  if (!user) return <div className="min-h-screen bg-background">
    <header className="sticky top-0 z-20 border-b border-border bg-card"><div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-6 py-4">
      <BrandLogo className="h-auto w-32 sm:w-44" /><Button asChild variant="outline"><Link to="/auth/client">Connexion</Link></Button>
    </div></header>
    <main className="mx-auto max-w-7xl px-6 pb-28 pt-6"><MarketplaceFeed /></main>
    <TabNav tabs={TABS} active="shop" onChange={(next) => { if (next !== "shop") { window.sessionStorage.setItem("mada-return-after-login", "/client"); window.location.assign("/auth/client"); } }} />
  </div>;

  return (
    <ProtectedShell expectedRole="client" title="Espace Client">
      <div className="pb-24">
        {tab === "shop" && <MarketplaceFeed />}
        {user && tab === "wallet" && <WalletPanel userId={user.id} />}
        {user && tab === "orders" && <OrdersList userId={user.id} role="client" />}
        {user && tab === "messages" && <MessagesPanel userId={user.id} />}
        {user && tab === "profile" && <ProfilePanel userId={user.id} />}
      </div>
      <TabNav tabs={TABS} active={tab} onChange={setTab} />
    </ProtectedShell>
  );
}
