import { BrandLogo } from "./BrandLogo";
import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, dashboardPathForRole, type AppRole } from "@/lib/auth";
import { LogOut } from "lucide-react";
import { NotificationsBell } from "./NotificationsBell";
import { useQueryClient } from "@tanstack/react-query";
import { logoutToEntry } from "@/lib/logout";

interface Props {
  expectedRole: AppRole;
  title: string;
  children: React.ReactNode;
}

export function ProtectedShell({ expectedRole, title, children }: Props) {
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: expectedRole === "client" ? "/auth/client" : "/auth/vendeur" });
      return;
    }
    if (role && role !== expectedRole) {
      navigate({ to: dashboardPathForRole(role) });
    }
  }, [user, role, loading, expectedRole, navigate]);

  async function handleLogout() {
    try {
      await logoutToEntry(queryClient);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Déconnexion impossible.");
    }
  }

  if (loading || !user || (role && role !== expectedRole)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-hero">
        <div className="animate-pulse text-muted-foreground">Chargement...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card sticky top-0 z-30 backdrop-blur">
        <div className="mx-auto max-w-7xl px-6 py-4 flex items-center justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="min-w-0">
              <BrandLogo className="h-auto w-32 sm:w-44" />
              <div className="mt-1 max-w-44 truncate text-sm font-black">{title}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <NotificationsBell />
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold hover:border-mada-red hover:text-mada-red transition-colors"
            >
              <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 pt-6 pb-28">{children}</main>
    </div>
  );
}
