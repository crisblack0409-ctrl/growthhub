/**
 * Re-export nomeado para bater com o deliverable pedido no sprint de
 * integração ("Hook / Helper de Precificação (useProductPricing.ts)").
 * A implementação real vive em `pricing.ts` junto com o restante da
 * engine de desconto por assinatura, para manter uma única fonte de
 * verdade — este arquivo existe só como ponto de entrada nomeado.
 */
export {
  useProductPricing,
  priceForTier,
  applyPixDiscount,
  canUseBoletoFaturado,
  formatBRL,
  TIER_DISCOUNT,
  TIER_LABEL,
  PIX_EXTRA_DISCOUNT,
  type SupplyTier,
  type PricedProduct,
} from "./pricing";
