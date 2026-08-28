import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { MOCK_PRODUCTS, MOCK_TIER, type Product } from "@/lib/marketplaceData";
import type { SupplyTier } from "@/lib/pricing";

const SIMULATED_LATENCY_MS = 200;
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------- Tier do usuário ----------------

export function useSupplyTier() {
  return useQuery({
    queryKey: ["supplyTier"],
    queryFn: async (): Promise<SupplyTier> => {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.from("subscriptions").select("tier").maybeSingle();
        if (error) throw error;
        return (data?.tier as SupplyTier) ?? "free";
      }
      await delay(SIMULATED_LATENCY_MS);
      return MOCK_TIER;
    },
  });
}

// ---------------- Catálogo ----------------

interface ProductRow {
  id: string;
  name: string;
  category: Product["category"];
  base_price_cents: number;
  stock_qty: number;
  unit_of_measure: Product["unitOfMeasure"];
  min_order_qty: number;
  image_url: string | null;
  description: string | null;
}

function mapProductRow(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    basePriceCents: row.base_price_cents,
    stockQty: Number(row.stock_qty),
    unitOfMeasure: row.unit_of_measure,
    minOrderQty: Number(row.min_order_qty ?? 1),
    imageUrl: row.image_url,
    description: row.description ?? "",
  };
}

export function useProducts() {
  return useQuery({
    queryKey: ["products"],
    queryFn: async (): Promise<Product[]> => {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from("products")
          .select("id, name, category, base_price_cents, stock_qty, unit_of_measure, min_order_qty, image_url, description")
          .order("category");
        if (error) throw error;
        return (data as ProductRow[]).map(mapProductRow);
      }
      await delay(SIMULATED_LATENCY_MS);
      return MOCK_PRODUCTS;
    },
  });
}

// ---------------- Carrinho ----------------

export interface CartEntry {
  productId: string;
  quantity: number;
}

export function useCart() {
  return useQuery({
    queryKey: ["cart"],
    queryFn: async (): Promise<CartEntry[]> => {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.from("cart_items").select("product_id, quantity");
        if (error) throw error;
        return data.map((r) => ({ productId: r.product_id as string, quantity: Number(r.quantity) }));
      }
      await delay(SIMULATED_LATENCY_MS);
      return [];
    },
  });
}

/** Adiciona (ou soma quantidade a) um item do carrinho. Também usado pela ponte do Customizador. */
export function useAddToCart() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (entries: CartEntry | CartEntry[]) => {
      const list = Array.isArray(entries) ? entries : [entries];

      if (isSupabaseConfigured && supabase) {
        for (const entry of list) {
          const { data: existing } = await supabase
            .from("cart_items")
            .select("id, quantity")
            .eq("product_id", entry.productId)
            .maybeSingle();

          if (existing) {
            await supabase
              .from("cart_items")
              .update({ quantity: Number(existing.quantity) + entry.quantity, updated_at: new Date().toISOString() })
              .eq("id", existing.id);
          } else {
            await supabase.from("cart_items").insert({ product_id: entry.productId, quantity: entry.quantity });
          }
        }
        return;
      }
      await delay(150);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cart"] }),
  });
}

export function useUpdateCartQuantity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ productId, quantity }: CartEntry) => {
      if (isSupabaseConfigured && supabase) {
        if (quantity <= 0) {
          await supabase.from("cart_items").delete().eq("product_id", productId);
        } else {
          await supabase
            .from("cart_items")
            .update({ quantity, updated_at: new Date().toISOString() })
            .eq("product_id", productId);
        }
        return;
      }
      await delay(100);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cart"] }),
  });
}

// ---------------- Checkout ----------------

export interface CheckoutInput {
  paymentMethod: "pix" | "cartao" | "boleto_faturado";
  shippingCep: string;
  shippingCents: number;
  lines: { product: Product; quantity: number; unitPriceCents: number; discountPct: number }[];
}

export function useCheckout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CheckoutInput) => {
      const subtotalCents = input.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
      const totalCents = subtotalCents + input.shippingCents;

      if (isSupabaseConfigured && supabase) {
        const { data: order, error } = await supabase
          .from("supply_orders")
          .insert({
            status: "pendente",
            payment_method: input.paymentMethod,
            subtotal_cents: subtotalCents,
            discount_cents: 0,
            shipping_cents: input.shippingCents,
            total_cents: totalCents,
            shipping_cep: input.shippingCep,
          })
          .select("id")
          .single();
        if (error) throw error;

        const items = input.lines.map((l) => ({
          order_id: order.id,
          product_id: l.product.id,
          product_name_snapshot: l.product.name,
          quantity: l.quantity,
          unit_price_cents: l.unitPriceCents,
          discount_pct: l.discountPct,
          line_total_cents: Math.round(l.unitPriceCents * l.quantity),
        }));
        const { error: itemsError } = await supabase.from("supply_order_items").insert(items);
        if (itemsError) throw itemsError;

        await supabase.from("cart_items").delete().neq("product_id", "");

        return order.id as string;
      }

      await delay(300);
      return "demo-order-id";
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cart"] });
    },
  });
}
