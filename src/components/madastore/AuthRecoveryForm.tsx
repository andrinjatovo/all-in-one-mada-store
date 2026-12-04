import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, emailCooldownRemaining, emailRequestKey } from "@/lib/auth-flow";

export function AuthRecoveryForm({ initialEmail = "", onBack }: { initialEmail?: string; onBack: () => void }) {
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    const tick = () => setRemaining(emailCooldownRemaining(Number(window.localStorage.getItem(emailRequestKey("recovery")))));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || emailCooldownRemaining(Number(window.localStorage.getItem(emailRequestKey("recovery")))) > 0) return;
    setBusy(true);
    setError("");
    window.localStorage.setItem(emailRequestKey("recovery"), String(Date.now()));
    setRemaining(emailCooldownRemaining(Date.now()));
    try {
      const { error: requestError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (requestError) {
        setError(authErrorMessage(requestError, "La demande n'a pas pu aboutir. Réessayez plus tard."));
        return;
      }
      setSent(true);
    } catch {
      setError("Connexion indisponible. Réessayez plus tard.");
    } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <h2 className="text-lg font-bold text-foreground">Mot de passe oublié</h2>
      <label className="block text-sm font-medium text-foreground">Adresse e-mail
        <input required type="email" autoComplete="email" value={email} disabled={busy}
          onChange={(event) => { setEmail(event.target.value); setSent(false); }}
          className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      </label>
      {sent && <p role="status" className="text-sm text-mada-green">Si un compte correspond à cette adresse, un e-mail de réinitialisation vous sera envoyé. Vérifiez aussi vos courriers indésirables.</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={busy || remaining > 0} className="h-auto w-full whitespace-normal py-3">
        {busy ? "Envoi en cours…" : remaining > 0 ? `Réessayer dans ${remaining} s` : "Envoyer le lien de réinitialisation"}
      </Button>
      <Button type="button" variant="link" className="w-full" onClick={onBack}>Retour à la connexion</Button>
    </form>
  );
}