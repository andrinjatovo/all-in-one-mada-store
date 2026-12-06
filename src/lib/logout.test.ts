import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";

const { signOut, replace } = vi.hoisted(() => ({ signOut: vi.fn(), replace: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signOut } } }));
import { logoutToEntry } from "./logout";

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("window", { location: { replace } });
});

describe("retour à l'accueil après déconnexion", () => {
  it("retourne à / et non au catalogue /client après suppression du cache privé", async () => {
    const client = new QueryClient();
    client.setQueryData(["wallet"], { balance: 100 });
    signOut.mockImplementation(async () => {
      expect(client.getQueryData(["wallet"])).toBeUndefined();
      expect(replace).not.toHaveBeenCalled();
      return { error: null };
    });
    await logoutToEntry(client);
    expect(signOut).toHaveBeenCalledOnce();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/");
  });
  it("ne prétend pas être déconnecté lorsque le service refuse la déconnexion", async () => {
    signOut.mockResolvedValue({ error: { message: "offline" } });
    await expect(logoutToEntry(new QueryClient())).rejects.toThrow();
    expect(replace).not.toHaveBeenCalled();
  });
});