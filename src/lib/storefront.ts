import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export type StorefrontVariant = { image_index: number; price_mga: number; colors: string[]; sizes: string[]; units?: string[]; custom?: string; stock?: number };
export type StorefrontProduct = {
  id: string; vendor_id: string; category_id: string | null; title: string; description: string | null;
  price_mga: number; price_usdt: number | null; stock: number; images: string[]; variants: StorefrontVariant[];
  video_url: string | null; unit: string | null; discount_percent: number; promo_until: string | null;
  sold_count: number; rating_avg: number; rating_count: number; availability: string | null;
  preorder: Json; advance_percent: number; created_at: string; view_count: number; click_count: number; final_price_mga: number;
};
export type StorefrontShop = { id: string; shop_name: string; logo_url: string | null; banner_url: string | null; description: string | null; created_at: string; rating_avg: number; rating_count: number };
export type StorefrontData = { products: StorefrontProduct[]; product: StorefrontProduct | null; shop: StorefrontShop | null; categories: { id: string; name: string; icon: string | null }[] };
export type StorefrontInput = { _product_id?: string; _vendor_id?: string; _category?: string; _q?: string; _tab?: string; _limit?: number; _offset?: number };

export async function readStorefront(input: StorefrontInput = {}): Promise<StorefrontData> {
  const { data, error } = await supabase.rpc("public_storefront", input);
  if (error) throw new Error("Le catalogue est temporairement indisponible. Veuillez réessayer.");
  return data as unknown as StorefrontData;
}