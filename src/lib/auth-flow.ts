export const AUTH_EMAIL_COOLDOWN_SECONDS = 60;

export function emailCooldownRemaining(sentAt: number, now = Date.now()): number {
  if (!Number.isFinite(sentAt) || sentAt <= 0) return 0;
  return Math.max(0, Math.ceil((sentAt + AUTH_EMAIL_COOLDOWN_SECONDS * 1000 - now) / 1000));
}

export function passwordValidation(password: string, confirmation: string): string | null {
  if (password.length < 6) return "Le mot de passe doit contenir au moins 6 caractères.";
  if (password !== confirmation) return "Les mots de passe ne correspondent pas.";
  return null;
}

export function safeLoginDestination(path: string | null): string | null {
  if (!path || !path.startsWith("/") || path.startsWith("//") || /[\\\u0000-\u0020]/.test(path)) return null;
  return path;
}

export function authErrorMessage(error: unknown, fallback: string): string {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit") return "Trop de demandes. Veuillez patienter avant de réessayer.";
  if (code === "email_not_confirmed") return "Confirmez votre adresse e-mail avant de vous connecter.";
  if (code === "otp_expired" || code === "otp_disabled") return "Ce lien est invalide ou expiré. Demandez un nouvel e-mail.";
  if (code === "weak_password") return "Ce mot de passe ne respecte pas les exigences de sécurité. Choisissez-en un plus robuste.";
  if (code === "same_password") return "Choisissez un mot de passe différent de l'ancien.";
  return fallback;
}

// UX throttle only: Cloud Auth enforces authoritative limits and token validity.
export function emailRequestKey(kind: "signup" | "recovery"): string {
  return `mada-auth-email-${kind}`;
}