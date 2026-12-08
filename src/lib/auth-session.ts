import { supabase } from "@/integrations/supabase/client";
import { dashboardPathForRole, type AppRole } from "@/lib/auth";
import { safeLoginDestination } from "@/lib/auth-flow";

// Profile/role assignment remains owned by the existing signup triggers.
export async function confirmedSessionDestination(): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || !user.email_confirmed_at) throw new Error("Confirmez votre adresse e-mail avant de continuer.");
  const snapshot: unknown = user.user_metadata["signup_legal_acceptances"];
  if (Array.isArray(snapshot)) {
    const { data: existing, error: readError } = await supabase.from("legal_acceptances")
      .select("doc_key, version").eq("user_id", user.id);
    if (readError) throw new Error("Impossible d'enregistrer vos acceptations. Réessayez.");
    const rows: { user_id: string; doc_key: string; version: string }[] = [];
    for (const entry of snapshot) {
      if (typeof entry !== "object" || entry === null || !("doc_key" in entry) || !("version" in entry)) continue;
      const key: unknown = entry.doc_key;
      const version: unknown = entry.version;
      if (typeof key !== "string" || !["cgu", "cgv", "confidentialite"].includes(key) || typeof version !== "string" || version.length > 32) continue;
      if (!existing?.some((row) => row.doc_key === key && row.version === version)) rows.push({ user_id: user.id, doc_key: key, version });
    }
    if (rows.length) {
      const { error: saveError } = await supabase.from("legal_acceptances").insert(rows);
      if (saveError) throw new Error("Impossible d'enregistrer vos acceptations. Réessayez.");
    }
  }
  const { data: roles, error: roleError } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  if (roleError) throw new Error("Impossible de charger votre espace. Réessayez.");
  const priority: AppRole[] = ["admin", "vendeur", "client"];
  const role = priority.find((candidate) => roles?.some((row) => row.role === candidate)) ?? null;
  // localStorage sert de secours quand le lien de confirmation s'ouvre dans un nouvel onglet.
  const intended = safeLoginDestination(window.sessionStorage.getItem("mada-return-after-login") ?? window.localStorage.getItem("mada-return-after-login"));
  window.sessionStorage.removeItem("mada-return-after-login");
  window.localStorage.removeItem("mada-return-after-login");
  return intended ?? dashboardPathForRole(role);
}