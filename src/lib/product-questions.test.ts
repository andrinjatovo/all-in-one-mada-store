import { describe, expect, it } from "vitest";
import { chatProductSchema, productAnswer, productQuestions } from "./product-questions";

const fixture = (patch: Record<string, unknown> = {}) => chatProductSchema.parse({
  id: "c4f54973-8c17-496a-9028-bd959bb45b3d", vendor_id: "cc7a85f4-03dd-4a33-9252-c5a503e4b204",
  title: "Chaussures", price_mga: 50000, stock: 6, unit: "paire", availability: "disponible_localement",
  discount_percent: 10, promo_until: "2026-12-10T00:00:00Z",
  variants: [{ price_mga: 60000, colors: ["Rouge"], sizes: ["38"], stock: 6 }, { price_mga: 70000, colors: ["Bleu"], sizes: ["40"], stock: 0 }], attributes: {}, preorder: {}, ...patch,
});
describe("réponses produit fondées sur les données enregistrées", () => {
  it("ne propose que les couleurs enregistrées des variantes disponibles", () => {
    const answer = productAnswer(fixture(), "colors");
    expect(answer).toContain("Rouge"); expect(answer).not.toContain("Bleu"); expect(answer).not.toContain("Vert");
  });
  it("ne propose que les pointures des variantes disponibles", () => {
    const answer = productAnswer(fixture(), "sizes"); expect(answer).toContain("38"); expect(answer).not.toContain("40");
  });
  it("applique le prix et la promotion courante à chaque variante", () => {
    const answer = productAnswer(fixture(), "price", Date.parse("2026-12-06"));
    expect(answer).toContain((45000).toLocaleString("fr-FR")); expect(answer).toContain((54000).toLocaleString("fr-FR"));
  });
  it("ne conserve pas une promotion expirée", () => {
    const answer = productAnswer(fixture(), "price", Date.parse("2026-12-11"));
    expect(answer).toContain((50000).toLocaleString("fr-FR")); expect(answer).not.toContain((45000).toLocaleString("fr-FR"));
  });
  it("ne transforme pas un produit sur commande en stock local", () => {
    expect(productAnswer(fixture({ availability: "sur_commande" }), "availability")).toContain("sur commande");
  });
  it("limite les quantités au stock réel", () => { expect(productAnswer(fixture(), "quantity")).toContain("6"); });
  it("ne propose aucune couleur quand le stock global est nul", () => { expect(productAnswer(fixture({ stock: 0 }), "colors")).not.toContain("Rouge"); });
  it("n'invente pas les délais manquants", () => { expect(productAnswer(fixture(), "dispatch")).not.toMatch(/\d/); });
  it("utilise les délais configurés sans confondre approvisionnement et préparation", () => {
    const answer = productAnswer(fixture({ availability: "sur_commande", preorder: { supply_days: 10, prep_days: 2 } }), "dispatch");
    expect(answer).toContain("10"); expect(answer).toContain("2");
  });
  it("ne chiffre pas la livraison sans destination", () => { expect(productAnswer(fixture(), "delivery")).not.toMatch(/\d/); });
  it("omet les questions de tailles et de matière si aucune donnée n'existe", () => {
    expect(productQuestions(fixture({ variants: [], attributes: {} })).map(q => q.key)).not.toContain("sizes");
    expect(productQuestions(fixture({ variants: [], attributes: {} })).map(q => q.key)).not.toContain("material");
  });
  it("préserve les unités réellement enregistrées sans conversion inventée", () => {
    expect(productAnswer(fixture({ unit: "kg", variants: [], discount_percent: 0 }), "unit")).toContain("/ kg");
    expect(productAnswer(fixture({ unit: "mL", variants: [] }), "unit")).toContain("/ mL");
  });
  it("n'invente pas de matière ou d'accessoire", () => {
    expect(productAnswer(fixture(), "material")).not.toContain("coton");
    expect(productAnswer(fixture(), "details")).not.toContain("chargeur");
  });
});