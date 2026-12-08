export type ProductSelection = { productId: string; imageIndex: number; qty: number; color: string | null; size: string | null; unit: string | null; mode: "buy" | "cart" };
export const PRODUCT_SELECTION_KEY = "mada-product-selection";
export const RETURN_AFTER_LOGIN_KEY = "mada-return-after-login";

export function parseProductSelection(raw: string | null, productId: string): ProductSelection | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return null;
    const p = value as Record<string, unknown>;
    if (p["productId"] !== productId || !Number.isInteger(p["imageIndex"]) || Number(p["imageIndex"]) < 0 ||
      !Number.isInteger(p["qty"]) || Number(p["qty"]) < 1 || !["buy", "cart"].includes(String(p["mode"]))) return null;
    const option = (key: string): string | null => typeof p[key] === "string" ? String(p[key]).slice(0, 200) : null;
    return { productId, imageIndex: Number(p["imageIndex"]), qty: Number(p["qty"]), color: option("color"), size: option("size"), unit: option("unit"), mode: p["mode"] === "buy" ? "buy" : "cart" };
  } catch { return null; }
}