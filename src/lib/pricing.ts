/**
 * Engine de Preço Dinâmico & Desconto por Plano (SaaS Tier Discount).
 *
 * `tier` é um conceito independente de `subscriptions/tenants.plan`
 * (que controla o acesso à Central de Recursos) — aqui ele controla
 * apenas o desconto aplicado no Marketplace de Insumos B2B.
 */

export type SupplyTier = "free" | "starter" | "pro" | "scale";

export const TIER_DISCOUNT: Record<SupplyTier, number> = {
  free: 0,
  starter: 0.03,
  pro: 0.10,
  scale: 0.15,
};

export const TIER_LABEL: Record<SupplyTier, string> = {
  free: "Free",
  starter: "Starter",
  pro: "Pro",
  scale: "Scale",
};

/** Desconto adicional para pagamento via Pix (somado ao desconto do tier). */
export const PIX_EXTRA_DISCOUNT = 0.04; // 4% — dentro da faixa de 3–5% pedida.

/** Apenas o tier "scale" habilita boleto faturado a prazo. */
export function canUseBoletoFaturado(tier: SupplyTier): boolean {
  return tier === "scale";
}

export interface PricedProduct {
  originalPriceCents: number;
  discountPct: number;
  finalPriceCents: number;
}

/**
 * Calcula o preço final de um produto para o tier do usuário logado.
 * `basePriceCents` vem direto de `products.base_price_cents`.
 */
export function priceForTier(basePriceCents: number, tier: SupplyTier): PricedProduct {
  const discountPct = TIER_DISCOUNT[tier];
  const finalPriceCents = Math.round(basePriceCents * (1 - discountPct));
  return { originalPriceCents: basePriceCents, discountPct, finalPriceCents };
}

/** Aplica o desconto extra do Pix sobre um preço já descontado pelo tier. */
export function applyPixDiscount(priceCents: number): number {
  return Math.round(priceCents * (1 - PIX_EXTRA_DISCOUNT));
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/**
 * Hook de conveniência: dado o tier atual, devolve funções já "presas"
 * a ele para precificar produtos sem repassar o tier toda vez.
 */
export function useProductPricing(tier: SupplyTier) {
  return {
    tier,
    discountPct: TIER_DISCOUNT[tier],
    label: TIER_LABEL[tier],
    priceFor: (basePriceCents: number) => priceForTier(basePriceCents, tier),
    canUseBoletoFaturado: canUseBoletoFaturado(tier),
  };
}
