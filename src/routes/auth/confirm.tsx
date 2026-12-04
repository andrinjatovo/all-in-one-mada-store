import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BrandLogo } from "@/components/madastore/BrandLogo";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { confirmedSessionDestination } from "@/lib/auth-session";

export const Route = createFileRoute("/auth/confirm")({
  head: () => ({ meta: [
    { title: "Confirmation e-mail — MADAO" },
    { name: "description", content: "Confirmez votre adresse e-mail pour activer votre compte MADAO." },
    { property: "og:title", content: "Confirmation e-mail — MADAO" },
    { property: "og:description", content: "Activation sécurisée de votre compte MADAO." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: ConfirmEmail,
});

function ConfirmEmail() {
  const [status, setStatus] = useState<"checking" | "valid" | "invalid">("checking");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    async function check() {
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(url.hash.slice(1));
      if (url.searchParams.has("error") || hash.has("error")) throw new Error("Lien invalide");
      const code = url.searchParams.get("code");
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) throw exchangeError;
      }
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user?.email_confirmed_at) throw new Error("Lien invalide");
      window.history.replaceState(null, "", window.location.pathname);
      if (active) setStatus("valid");
    }
    void check().catch(() => { if (active) setStatus("invalid"); });
    return () => { active = false; };
  }, []);
  async function continueToAccount() {
    if (busy) return;
    setBusy(true);
    try { window.location.assign(await confirmedSessionDestination()); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Réessayez plus tard."); setBusy(false); }
  }
  return (
    <main className="min-h-screen bg-gradient-hero px-6 py-12 text-foreground">
      <div className="mx-auto max-w-md space-y-6 rounded-3xl border border-border bg-card p-8">
        <BrandLogo className="mx-auto h-auto w-56 max-w-full" />
        <h1 className="text-2xl font-bold">Confirmation e-mail</h1>
        <p role="status" className="text-sm text-muted-foreground">
          {status === "checking" ? "Vérification du lien…" : status === "valid" ? "Votre adresse e-mail est confirmée. Votre compte est activé." : "Ce lien est invalide, expiré ou déjà utilisé. Connectez-vous si votre adresse est déjà confirmée, ou demandez un nouvel e-mail depuis la connexion."}
        </p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {status === "valid" && <Button className="w-full" disabled={busy} onClick={continueToAccount}>{busy ? "Patientez…" : "Continuer vers mon espace"}</Button>}
        {status === "invalid" && <div className="flex flex-wrap gap-3"><Button asChild variant="outline"><a href="/auth/client">Connexion Client</a></Button><Button asChild variant="outline"><a href="/auth/vendeur">Connexion Vendeur</a></Button></div>}
      </div>
    </main>
  );
}