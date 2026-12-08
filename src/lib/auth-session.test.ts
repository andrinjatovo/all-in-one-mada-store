import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn(), storageGet: vi.fn(), storageRemove: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getUser: mocks.getUser }, from: mocks.from } }));
vi.mock("@/lib/auth", () => ({ dashboardPathForRole: (role: string | null) => role ? `/${role}` : "/" }));
import { confirmedSessionDestination } from "./auth-session";

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("window", { sessionStorage: { getItem: mocks.storageGet, removeItem: mocks.storageRemove }, localStorage: { getItem: () => null, removeItem: () => undefined } });
});

describe("confirmation et permissions existantes", () => {
  it("interdit de continuer quand l'adresse n'est pas confirmée", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "client", email_confirmed_at: null } }, error: null });
    await expect(confirmedSessionDestination()).rejects.toThrow();
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("ne transforme pas un Client en Vendeur même si les métadonnées le demandent", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "client", email_confirmed_at: "2026-12-04", user_metadata: { role: "vendeur" } } }, error: null });
    mocks.from.mockReturnValue({ select: () => ({ eq: () => Promise.resolve({ data: [{ role: "client" }], error: null }) }) });
    await expect(confirmedSessionDestination()).resolves.toBe("/client");
    expect(mocks.from).toHaveBeenCalledTimes(1);
    expect(mocks.from).toHaveBeenCalledWith("user_roles");
  });
  it("ne transforme pas un Vendeur en Client depuis la connexion Client", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "vendor", email_confirmed_at: "2026-12-04", user_metadata: { role: "client" } } }, error: null });
    mocks.from.mockReturnValue({ select: () => ({ eq: () => Promise.resolve({ data: [{ role: "vendeur" }], error: null }) }) });
    await expect(confirmedSessionDestination()).resolves.toBe("/vendeur");
  });
  it("ne redirige pas et n'invente pas de rôle après une erreur de lecture", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "vendor", email_confirmed_at: "2026-12-04", user_metadata: {} } }, error: null });
    mocks.from.mockReturnValue({ select: () => ({ eq: () => Promise.resolve({ data: null, error: { message: "denied" } }) }) });
    await expect(confirmedSessionDestination()).rejects.toThrow();
  });
});