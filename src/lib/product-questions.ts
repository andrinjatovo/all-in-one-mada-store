import { z } from "zod";

export const questionKey = z.enum(["availability", "stock", "colors", "sizes", "price", "delivery", "dispatch", "quantity", "material", "unit", "details"]);
export type QuestionKey = z.infer<typeof questionKey>;
export const missingProductInformation = "Cette information n'est pas encore disponible. Le Vendeur pourra vous confirmer.";
const variantSchema = z.object({
  price_mga: z.number().nonnegative().optional(), colors: z.array(z.string()).optional(),
  sizes: z.array(z.string()).optional(), units: z.array(z.string()).optional(),
  stock: z.number().nonnegative().optional(), custom: z.string().optional(),
});
export const chatProductSchema = z.object({
  id: z.string().uuid(), vendor_id: z.string().uuid(), title: z.string(),
  price_mga: z.number().nonnegative().nullable(), stock: z.number().nonnegative().nullable(),
  unit: z.string().nullable(), availability: z.string().nullable(),
  discount_percent: z.number().nullable(), promo_until: z.string().nullable(),
  variants: z.unknown().transform(v => z.array(variantSchema).safeParse(v).data ?? []),
  attributes: z.unknown().transform(v => z.object({ material: z.string().optional(), product_type: z.string().optional(), model: z.string().optional(), accessories: z.string().optional(), specifications: z.string().optional() }).safeParse(v).data ?? {}),
  preorder: z.unknown().transform(v => z.object({ prep_days: z.union([z.string(), z.number()]).optional(), supply_days: z.union([z.string(), z.number()]).optional(), available_at: z.string().optional() }).safeParse(v).data ?? {}),
});
export type ChatProduct = z.infer<typeof chatProductSchema>;
const unique = (values: string[]) => [...new Set(values.map(v => v.trim()).filter(Boolean))];
const mga = (price: number) => `${price.toLocaleString("fr-FR")} Ar`;
export function productQuestions(p: ChatProduct): { key: QuestionKey; label: string }[] {
  const questions: { key: QuestionKey; label: string }[] = [
    { key: "availability", label: "Ce produit est-il disponible ?" },
    { key: "price", label: "Quel est le prix de ce produit ?" },
  ];
  if (p.variants.some(v => v.colors?.length)) questions.push({ key: "colors", label: "Quelles couleurs sont disponibles ?" });
  if (p.variants.some(v => v.sizes?.length)) questions.push({ key: "sizes", label: /chauss|basket|sandale|botte/i.test(p.attributes.product_type ?? p.title) ? "Quelles pointures sont disponibles ?" : "Quelles tailles ou pointures sont disponibles ?" });
  if (p.attributes.material?.trim()) questions.push({ key: "material", label: "Quelle est la matière ?" });
  if (p.unit || p.variants.some(v => v.units?.length)) questions.push({ key: "unit", label: p.unit === "kg" ? "Quel est le prix par kg ?" : p.unit === "L" ? "Quel est le volume et le prix par litre ?" : p.unit === "mL" ? "Quel est le volume et le prix par mL ?" : /^(cm|m|m²|m³)$/.test(p.unit ?? "") ? "Quelles dimensions sont proposées ?" : "Quelle est l’unité de vente ?" });
  if (p.attributes.model || p.attributes.accessories || p.attributes.specifications || p.variants.some(v => v.custom)) questions.push({ key: "details", label: "Quels modèles et caractéristiques sont proposés ?" });
  questions.push({ key: "stock", label: "Le produit est-il en stock ?" }, { key: "delivery", label: "Combien coûte la livraison ?" }, { key: "dispatch", label: "Quand le produit sera-t-il expédié ?" }, { key: "quantity", label: "Puis-je commander plusieurs pièces ?" });
  return questions;
}
export function productAnswer(p: ChatProduct, key: QuestionKey, now = Date.now()): string {
  // Zero-stock variants remain recorded, but must not be advertised as available.
  const available = p.variants.filter(v => v.stock === undefined || v.stock > 0);
  const list = (values: string[], prefix: string) => { const clean = unique(values); return clean.length ? `${prefix} : ${clean.join(", ")}.` : missingProductInformation; };
  const promo = (p.discount_percent ?? 0) > 0 && (p.discount_percent ?? 0) < 100 && (!p.promo_until || new Date(p.promo_until).getTime() > now) ? p.discount_percent ?? 0 : 0;
  const price = (value: number) => mga(promo ? Math.floor(value * (100 - promo) / 100) : value);
  switch (key) {
    case "availability": return p.stock === null ? missingProductInformation : p.stock === 0 ? "Ce produit n’est actuellement pas disponible à la commande." : p.availability === "sur_commande" ? "Ce produit est disponible sur commande, et non en stock local. Le Vendeur confirmera l’approvisionnement." : "Oui, ce produit est actuellement disponible en stock.";
    case "stock": return p.stock === null ? missingProductInformation : p.availability === "sur_commande" ? `Sur commande : ${p.stock} ${p.unit ?? "pièce(s)"} au maximum ; ce n’est pas un stock local.` : `Stock enregistré : ${p.stock} ${p.unit ?? "pièce(s)"}.`;
    case "colors": return p.stock === 0 ? "Aucune couleur disponible actuellement." : list(available.flatMap(v => v.colors ?? []), "Couleurs disponibles");
    case "sizes": return p.stock === 0 ? "Aucune taille ou pointure disponible actuellement." : list(available.flatMap(v => v.sizes ?? []), "Tailles / pointures disponibles");
    case "price": {
      const lines = p.price_mga === null ? [] : [`Prix actuel : ${price(p.price_mga)}${p.unit ? ` / ${p.unit}` : ""}.`];
      p.variants.forEach((v, i) => { if (v.price_mga !== undefined) lines.push(`Variante ${i + 1}${v.colors?.length || v.sizes?.length ? ` (${[...(v.colors ?? []), ...(v.sizes ?? [])].join(", ")})` : ""} : ${price(v.price_mga)}${v.stock === 0 ? " — indisponible" : ""}.`); });
      return lines.length ? lines.join("\n") : missingProductInformation;
    }
    case "delivery": return "Les frais dépendent de votre adresse et de la zone de livraison de la boutique. Aucun montant ne peut être confirmé sans destination ; le Vendeur pourra vous confirmer.";
    case "dispatch": {
      const prep = p.preorder.prep_days;
      const supply = p.preorder.supply_days;
      const lines: string[] = [];
      if (p.availability === "sur_commande" && supply !== undefined && supply !== "" && Number.isFinite(Number(supply)) && Number(supply) >= 0) lines.push(`Approvisionnement estimé : ${supply} jour(s).`);
      if (prep !== undefined && prep !== "" && Number.isFinite(Number(prep)) && Number(prep) >= 0) lines.push(`Préparation et expédition estimées : ${prep} jour(s)${p.availability === "sur_commande" ? " après approvisionnement" : ""}.`);
      return lines.length ? `${lines.join(" ")} Le Vendeur confirmera la date d’expédition.` : missingProductInformation;
    }
    case "quantity": return p.stock === null ? missingProductInformation : p.stock > 1 ? `Oui, jusqu’à ${p.stock} ${p.unit ?? "pièce(s)"} selon le stock enregistré. La quantité disponible peut varier selon la variante.` : p.stock === 1 ? "Une seule unité est actuellement disponible à la commande." : "Aucune unité disponible actuellement.";
    case "material": return p.attributes.material?.trim() ? `Matière : ${p.attributes.material}.` : missingProductInformation;
    case "unit": return [p.unit ? `Unité de vente : ${p.unit}${p.price_mga !== null ? ` — ${price(p.price_mga)} / ${p.unit}` : ""}.` : "", unique(available.flatMap(v => v.units ?? [])).join(", ")].filter(Boolean).join("\n") || missingProductInformation;
    case "details": return list([p.attributes.model ?? "", p.attributes.specifications ?? "", p.attributes.accessories ?? "", ...p.variants.map(v => v.custom ?? "")], "Informations enregistrées");
  }
}