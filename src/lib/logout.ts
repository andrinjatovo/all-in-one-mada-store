import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Both account exit controls return to the entry page, never the catalog. */
export async function logoutToEntry(queryClient: QueryClient): Promise<void> {
  await queryClient.cancelQueries();
  queryClient.clear();
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error("La déconnexion a échoué. Veuillez réessayer.");
  window.location.replace("/");
}