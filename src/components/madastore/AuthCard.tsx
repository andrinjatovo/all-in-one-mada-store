import { BrandLogo } from "./BrandLogo";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { docVersion } from "@/lib/legal";
import { confirmedSessionDestination } from "@/lib/auth-session";
import { authErrorMessage, emailCooldownRemaining, emailRequestKey, passwordValidation } from "@/lib/auth-flow";
import { Button } from "@/components/ui/button";
import { AuthPasswordField } from "./AuthPasswordField";
import { AuthRecoveryForm } from "./AuthRecoveryForm";
import { ArrowLeft, ExternalLink } from "lucide-react";

const LEGAL_CHECKS = [
  { key: "cgu", slug: "cgu", label: "J'ai lu et j'accepte les", link: "CGU" },
  { key: "cgv", slug: "cgv", label: "J'ai lu et j'accepte les", link: "CGV" },
  {
    key: "confidentialite",
    slug: "confidentialite",
    label: "J'ai pris connaissance de la",
    link: "Politique de Confidentialité",
  },
] as const;

interface Props {
  variant: "client" | "vendeur";
  title: string;
  subtitle: string;
  accent: "red" | "green";
  icon: ReactNode;
}

export function AuthCard({ variant, title, subtitle, accent, icon }: Props) {
  const [mode, setMode] = useState<"login" | "signup" | "forgot" | "verify">("login");
  const [loading, setLoading] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [formError, setFormError] = useState("");
  const [remaining, setRemaining] = useState(0);
  const [verificationEmail, setVerificationEmail] = useState("");
  useEffect(() => {
    const tick = () => setRemaining(emailCooldownRemaining(Number(window.localStorage.getItem(emailRequestKey("signup")))));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // common
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // client signup
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  // vendor signup
  const [shopName, setShopName] = useState("");

  // legal acceptance
  const [accepted, setAccepted] = useState<Record<string, boolean>>({
    cgu: false,
    cgv: false,
    confidentialite: false,
  });
  const allAccepted = LEGAL_CHECKS.every((c) => accepted[c.key]);


  const accentBtn =
    accent === "red"
      ? "bg-gradient-red shadow-glow-red"
      : "bg-mada-green shadow-glow-green";
  const accentText = accent === "red" ? "text-mada-red" : "text-mada-green";
  const accentBorder = accent === "red" ? "border-mada-red" : "border-mada-green";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setFormError("");
    if (mode === "signup") {
      const validation = passwordValidation(password, confirmation);
      if (validation) { setFormError(validation); return; }
      if (emailCooldownRemaining(Number(window.localStorage.getItem(emailRequestKey("signup")))) > 0) {
        setFormError("Veuillez patienter avant de demander un nouvel e-mail."); return;
      }
    }
    setLoading(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) {
          setFormError(authErrorMessage(error, "Adresse e-mail ou mot de passe incorrect."));
          if (error.code === "email_not_confirmed") setVerificationEmail(email.trim());
          return;
        }
        const destination = await confirmedSessionDestination();
        toast.success("Connecté avec succès");
        window.location.assign(destination);
      } else if (mode === "signup") {
        if (!allAccepted) throw new Error("Veuillez accepter les conditions obligatoires");
        const metadata =
          variant === "vendeur"
            ? { role: "vendeur", shop_name: shopName, phone }
            : { role: "client", full_name: fullName, phone, address };
        const { data: signUpData, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { ...metadata, signup_legal_acceptances: LEGAL_CHECKS.map((check) => ({ doc_key: check.key, version: docVersion(check.key) })) }, emailRedirectTo: `${window.location.origin}/auth/confirm` },
        });
        if (error) { setFormError(authErrorMessage(error, "Impossible de créer le compte. Réessayez plus tard ou utilisez la récupération du mot de passe.")); return; }
        window.localStorage.setItem(emailRequestKey("signup"), String(Date.now()));
        setRemaining(emailCooldownRemaining(Date.now()));
        if (signUpData.user && signUpData.session) {
          window.location.assign(await confirmedSessionDestination());
          return;
        }
        setVerificationEmail(email.trim());
        setPassword(""); setConfirmation(""); setMode("verify");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      setFormError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function resendConfirmation() {
    if (loading || emailCooldownRemaining(Number(window.localStorage.getItem(emailRequestKey("signup")))) > 0) return;
    setLoading(true); setFormError("");
    window.localStorage.setItem(emailRequestKey("signup"), String(Date.now()));
    setRemaining(emailCooldownRemaining(Date.now()));
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email: verificationEmail, options: { emailRedirectTo: `${window.location.origin}/auth/confirm` } });
      if (error) { setFormError(authErrorMessage(error, "La demande n'a pas pu aboutir. Réessayez plus tard.")); return; }
      toast.success("Si une confirmation est nécessaire, un nouvel e-mail vous sera envoyé.");
    } catch { setFormError("Connexion indisponible. Réessayez plus tard."); }
    finally { setLoading(false); }
  }

  return (
    <div className="min-h-screen bg-gradient-hero flex flex-col">
      <div className="mx-auto w-full max-w-md px-6 py-10 flex-1 flex flex-col">
        <Link
          to="/"
          className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8"
        >
          <ArrowLeft className="h-4 w-4" /> Retour à l'accueil
        </Link>

        <div className="rounded-3xl border border-border bg-card/90 backdrop-blur p-8 shadow-xl animate-mada-fade-up">
          <div className="flex flex-col items-center gap-3 text-center">
            <BrandLogo className="h-auto w-56" />
            <div
              className={`flex h-14 w-14 items-center justify-center rounded-2xl border-2 ${accentBorder} ${accentText}`}
            >
              {icon}
            </div>
            <h1 className="text-2xl font-black tracking-tight">{title}</h1>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>

          {/* Tabs */}
          {(mode === "login" || mode === "signup") && <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
            {(["login", "signup"] as const).map((m) => (
              <Button
                key={m}
                type="button"
                disabled={loading}
                variant="ghost"
                onClick={() => { setMode(m); setFormError(""); }}
                className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                  mode === m
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {m === "login" ? "Connexion" : "Inscription"}
              </Button>
            ))}
          </div>}

          {mode === "forgot" && <AuthRecoveryForm initialEmail={email} onBack={() => { setMode("login"); setFormError(""); }} />}
          {mode === "verify" && <div className="mt-6 space-y-4">
            <h2 className="text-lg font-bold">Vérifiez votre adresse e-mail</h2>
            <p role="status" className="text-sm text-muted-foreground">Si une confirmation est nécessaire pour {verificationEmail}, un e-mail vous sera envoyé. Ouvrez son lien pour activer votre compte. Vérifiez aussi vos courriers indésirables.</p>
            {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
            <Button type="button" disabled={loading || remaining > 0} onClick={resendConfirmation} className="h-auto w-full whitespace-normal py-3">{remaining > 0 ? `Renvoyer dans ${remaining} s` : "Renvoyer l'e-mail de confirmation"}</Button>
            <Button variant="link" className="w-full" onClick={() => { setMode("login"); setFormError(""); }}>Retour à la connexion</Button>
          </div>}

          {(mode === "login" || mode === "signup") && <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === "signup" && variant === "client" && (
              <Field label="Nom complet" required>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="input"
                />
              </Field>
            )}
            {mode === "signup" && variant === "vendeur" && (
              <Field label="Nom de la boutique" required>
                <input
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="input"
                />
              </Field>
            )}

            <Field label="Email" required>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                autoComplete="email"
              />
            </Field>

            {mode === "signup" && (
              <Field label="Téléphone" required={variant === "vendeur"}>
                <input
                  required={variant === "vendeur"}
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="input"
                  placeholder="+261 ..."
                />
              </Field>
            )}

            {mode === "signup" && variant === "client" && (
              <Field label="Adresse">
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="input"
                />
              </Field>
            )}

            <AuthPasswordField label="Mot de passe" value={password} onChange={setPassword} disabled={loading}
              {...(mode === "signup" ? { minLength: 6 } : {})} autoComplete={mode === "login" ? "current-password" : "new-password"} />
            {mode === "login" && <div className="flex flex-col items-end gap-1">
              <Button type="button" variant="link" className={`h-auto p-0 text-sm ${accentText}`} disabled={loading} onClick={() => { setMode("forgot"); setFormError(""); }}>Mot de passe oublié ?</Button>
              {verificationEmail && <Button type="button" variant="link" className="h-auto whitespace-normal p-0 text-sm" disabled={loading} onClick={() => { setMode("verify"); setFormError(""); }}>Renvoyer l'e-mail de confirmation</Button>}
            </div>}
            {mode === "signup" && <AuthPasswordField label="Confirmer le mot de passe" value={confirmation} onChange={setConfirmation} autoComplete="new-password" minLength={6} disabled={loading} />}

            {mode === "signup" && (
              <div className="space-y-2.5 rounded-xl border border-border bg-muted/40 p-3.5">
                {LEGAL_CHECKS.map((c) => (
                  <label key={c.key} className="flex items-start gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={!!accepted[c.key]}
                      onChange={(e) =>
                        setAccepted((s) => ({ ...s, [c.key]: e.target.checked }))
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-mada-green)]"
                    />
                    <span className="min-w-0 flex-1 leading-snug">
                      {c.label}{" "}
                      <Link
                        to="/legal/$slug"
                        params={{ slug: c.slug }}
                        target="_blank"
                        className="inline-flex items-center gap-1 font-bold text-mada-green underline underline-offset-2"
                      >
                        {c.link}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </span>
                  </label>
                ))}
                <Link
                  to="/legal"
                  target="_blank"
                  className="block pt-1 text-xs text-muted-foreground underline underline-offset-2"
                >
                  Voir tous les documents juridiques
                </Link>
              </div>
            )}

            {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
            <Button
              type="submit"
              disabled={loading || (mode === "signup" && (!allAccepted || remaining > 0))}
              className={`h-auto w-full whitespace-normal rounded-xl ${accentBtn} px-6 py-3.5 text-base font-bold text-primary-foreground transition-all hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed`}
            >
              {loading ? "Patientez..." : mode === "login" ? "Se connecter" : remaining > 0 ? `Réessayer dans ${remaining} s` : "Créer mon compte"}
            </Button>
          </form>}

          {variant === "vendeur" && mode === "signup" && (
            <p className="mt-4 text-xs text-center text-muted-foreground">
              ⚠️ Votre compte vendeur devra être validé par l'administrateur avant d'être actif.
            </p>
          )}
        </div>
      </div>

      <style>{`
        .input {
          width: 100%;
          padding: 0.75rem 1rem;
          border-radius: 0.75rem;
          border: 1px solid var(--color-border);
          background: var(--color-background);
          color: var(--color-foreground);
          font-size: 0.95rem;
          transition: all 0.15s;
        }
        .input:focus {
          outline: none;
          border-color: var(--color-ring);
          box-shadow: 0 0 0 3px color-mix(in oklab, var(--color-ring) 20%, transparent);
        }
      `}</style>
    </div>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label} {required && <span className="text-mada-red">*</span>}
      </span>
      {children}
    </label>
  );
}
