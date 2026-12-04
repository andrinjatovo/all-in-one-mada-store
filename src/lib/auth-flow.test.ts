import { describe, expect, it } from "vitest";
import { authErrorMessage, emailCooldownRemaining, passwordValidation, safeLoginDestination } from "./auth-flow";

describe("authentification", () => {
  it("refuse des mots de passe différents à l'inscription ou à la récupération", () => {
    expect(passwordValidation("secure123", "different123")).not.toBeNull();
    expect(passwordValidation("secure123", "secure123")).toBeNull();
  });
  it("conserve le minimum existant de six caractères sans imposer de changement aux anciens comptes", () => {
    expect(passwordValidation("12345", "12345")).not.toBeNull();
    expect(passwordValidation("123456", "123456")).toBeNull();
  });
  it("attend 60 secondes entre les demandes d'e-mail", () => {
    expect(emailCooldownRemaining(1000, 1000)).toBe(60);
    expect(emailCooldownRemaining(1000, 60999)).toBe(1);
    expect(emailCooldownRemaining(1000, 61000)).toBe(0);
  });
  it("ne révèle pas l'existence d'un compte dans les erreurs de récupération", () => {
    expect(authErrorMessage({ code: "user_not_found" }, "neutral")).toBe("neutral");
    expect(authErrorMessage({ code: "invalid_credentials" }, "neutral")).toBe("neutral");
  });
  it("préserve un lien produit interne mais refuse les redirections externes", () => {
    expect(safeLoginDestination("/product/123?quantity=2")).toBe("/product/123?quantity=2");
    expect(safeLoginDestination("//example.com")).toBeNull();
    expect(safeLoginDestination("/\\example.com")).toBeNull();
    expect(safeLoginDestination("https://example.com")).toBeNull();
  });
});