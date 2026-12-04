import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BrandLogo } from "@/components/madastore/BrandLogo";
import { AuthPasswordField } from "@/components/madastore/AuthPasswordField";
import { AuthRecoveryForm } from "@/components/madastore/AuthRecoveryForm";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, passwordValidation } from "@/lib/auth-flow";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "Réinitialiser le mot de passe — MADAO" },
    { name: "description", content: "Définissez un nouveau mot de passe MADAO depuis votre lien de récupération sécurisé." },
    { property: "og:title", content: "Réinitialiser le mot de passe — MADAO" },
    { property: "og:description", content: "Récupération sécurisée du compte Client ou Vendeur MADAO." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: ResetPassword,
});

function ResetPassword() {
  const [state, setState] = useState<"checking" | "ready" | "invalid" | "done">("checking");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [requestNew, setRequestNew] = useState(false);
  const [recoveryUserId, setRecoveryUserId] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(url.hash.slice(1));
    async function allowRecovery() {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Lien invalide");
      if (!active) return;
      setRecoveryUserId(user.id);
      setState("ready");
      window.history.replaceState(null, "", window.location.pathname);
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") window.setTimeout(() => { void allowRecovery().catch(() => { if (active) setState("invalid"); }); }, 0);
    });
    async function checkLink() {
      if (hash.has("error") || url.searchParams.has("error")) throw new Error("Lien invalide");
      const tokenHash = url.searchParams.get("token_hash");
      if (tokenHash && url.searchParams.get("type") === "recovery") {
        const { error: tokenError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
        if (tokenError) throw tokenError;
        await allowRecovery();
        return;
      }
      // The SDK consumes implicit recovery tokens and revalidates the session.
      if (hash.get("type") === "recovery" && hash.get("access_token") && hash.get("refresh_token")) {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !session || session.access_token !== hash.get("access_token")) throw new Error("Lien invalide");
        await allowRecovery();
        return;
      }
      throw new Error("Lien de récupération requis");
    }
    void checkLink().catch(() => { if (active) setState("invalid"); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || state !== "ready" || !recoveryUserId) return;
    const validation = passwordValidation(password, confirmation);
    if (validation) { setError(validation); return; }
    setBusy(true);
    setError("");
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || user?.id !== recoveryUserId) { setState("invalid"); return; }
      // Recovery sessions are exempt from current_password; normal sessions are not.
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) { setError(authErrorMessage(updateError, "Le mot de passe n'a pas été modifié. Demandez un nouveau lien si nécessaire.")); return; }
      setPassword(""); setConfirmation(""); setState("done");
      await supabase.auth.signOut({ scope: "local" });
    } catch { setError("Connexion indisponible. Veuillez réessayer."); }
    finally { setBusy(false); }
  }
  return (
    <main className="min-h-screen bg-gradient-hero px-6 py-12 text-foreground">
      <div className="mx-auto max-w-md rounded-3xl border border-border bg-card p-8">
        <BrandLogo className="mx-auto mb-6 h-auto w-56 max-w-full" />
        <h1 className="text-2xl font-bold">Nouveau mot de passe</h1>
        {state === "checking" && <p role="status" className="mt-4 text-sm text-muted-foreground">Vérification du lien…</p>}
        {state === "ready" && <form onSubmit={submit} className="mt-6 space-y-4">
          <AuthPasswordField label="Nouveau mot de passe" value={password} onChange={setPassword} autoComplete="new-password" minLength={6} disabled={busy} />
          <AuthPasswordField label="Confirmer le mot de passe" value={confirmation} onChange={setConfirmation} autoComplete="new-password" minLength={6} disabled={busy} />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={busy} className="h-auto w-full whitespace-normal py-3">{busy ? "Enregistrement…" : "Enregistrer le nouveau mot de passe"}</Button>
        </form>}
        {state === "invalid" && <><p role="alert" className="mt-4 text-sm text-destructive">Ce lien est invalide, expiré ou déjà utilisé. Demandez un nouveau lien de réinitialisation.</p>
          {requestNew ? <AuthRecoveryForm onBack={() => setRequestNew(false)} /> : <Button className="mt-4 h-auto w-full whitespace-normal py-3" onClick={() => setRequestNew(true)}>Demander un nouveau lien</Button>}</>}
        {state === "done" && <p role="status" className="mt-4 text-sm text-mada-green">Votre mot de passe est modifié. Connectez-vous avec votre nouveau mot de passe.</p>}
        <div className="mt-6 flex flex-wrap gap-3"><Button asChild variant="link"><a href="/auth/client">Connexion Client</a></Button><Button asChild variant="link"><a href="/auth/vendeur">Connexion Vendeur</a></Button></div>
      </div>
    </main>
  );
}