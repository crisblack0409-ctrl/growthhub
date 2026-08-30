import { useMemo } from "react";
import { useProducts, useAddToCart } from "@/lib/marketplaceQueries";

/**
 * Calculadora de Insumos do Customizador.
 *
 * Recebe o tipo de peça e a grade de tamanhos definida no Estúdio de
 * Customização e estima o consumo de matéria-prima (tecido, filme/tinta
 * de estampa, aviamentos) para gerar a lista de compra sugerida.
 *
 * As regras de rendimento abaixo são estimativas de mercado para uma
 * confecção de pequeno/médio porte — ajustar conforme o rendimento real
 * medido em produção.
 */

export type ProductType =
  | "tshirt_sport"
  | "polo"
  | "oversized"
  // ---- Modelos do Estúdio 3D (ProductStudio3D) ----
  | "tshirt_dryfit"
  | "oversized_streetwear"
  | "hoodie"
  | "jaqueta_corta_vento"
  | "regata"
  | "jogger"
  | "bone";

export type Size = "PP" | "P" | "M" | "G" | "GG" | "XG" | "XGG";

export interface SizeBreakdown {
  PP?: number;
  P?: number;
  M?: number;
  G?: number;
  GG?: number;
  XG?: number;
  XGG?: number;
}

export interface MaterialEstimatorInput {
  productType: ProductType;
  totalQuantity: number;
  sizeBreakdown: SizeBreakdown;
}

export interface MaterialEstimate {
  /** Chave estável usada para casar com um produto do catálogo (ver CATALOG_MATCH_KEYWORDS abaixo). */
  key: "tecido" | "filme_estampa" | "tinta" | "etiqueta" | "embalagem";
  label: string;
  quantity: number;
  unit: "metro" | "un" | "kg" | "bobina" | "pacote";
  note: string;
}

/** Rendimento de malha por peça no tamanho M (metros), variando por tipo de produto. */
const FABRIC_YIELD_PER_PIECE: Record<ProductType, number> = {
  tshirt_sport: 0.28,
  polo: 0.32,
  oversized: 0.35,
  tshirt_dryfit: 0.27,
  oversized_streetwear: 0.4,
  hoodie: 0.65,
  jaqueta_corta_vento: 0.55,
  regata: 0.2,
  jogger: 0.6,
  bone: 0.08,
};

/**
 * Multiplicador de consumo por tamanho, relativo ao M (base = 1.0).
 * Tamanhos maiores (GG/XG) consomem mais tecido por peça; PP/P consomem menos.
 */
const SIZE_YIELD_MULTIPLIER: Record<Size, number> = {
  PP: 0.85,
  P: 0.92,
  M: 1.0,
  G: 1.08,
  GG: 1.18,
  XG: 1.28,
  XGG: 1.38,
};

/** Quantas peças um rolo/bobina de filme DTF ou papel sublimático cobre, em média. */
const PIECES_PER_PRINT_ROLL = 40;

export const PRODUCT_TYPE_LABEL: Record<ProductType, string> = {
  tshirt_sport: "Camiseta Esportiva",
  polo: "Camisa Polo Corporativa (Piquet)",
  oversized: "Oversized",
  tshirt_dryfit: "Camiseta Tradicional (Dry-Fit)",
  oversized_streetwear: "Camiseta Oversized Streetwear",
  hoodie: "Moletom Canguru (Hoodie)",
  jaqueta_corta_vento: "Jaqueta Corta-Vento",
  regata: "Regata de Treino",
  jogger: "Calça Jogger / Moletom",
  bone: "Boné (Trucker / Dad Hat)",
};

/**
 * Arredonda para cima na casa decimal pedida, corrigindo o ruído de ponto
 * flutuante do JS (ex: 0.28 * 20 pode virar 5.600000000000001, o que faria
 * um `Math.ceil` ingênuo estourar para 5.7 em vez de 5.6). Subtraímos um
 * epsilon relativo antes de arredondar para cima.
 */
function ceilToDecimals(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.ceil(value * factor - 1e-9) / factor;
}

/**
 * Calcula a metragem de tecido considerando o rendimento por tamanho —
 * uma grade concentrada em GG/XG consome mais tecido que a mesma
 * quantidade de peças em PP/P.
 */
function calculateFabricMeters(productType: ProductType, sizeBreakdown: SizeBreakdown, totalQuantity: number): number {
  const baseYield = FABRIC_YIELD_PER_PIECE[productType];
  const sizes = Object.keys(sizeBreakdown) as Size[];

  const hasBreakdown = sizes.some((size) => (sizeBreakdown[size] ?? 0) > 0);
  if (!hasBreakdown) {
    // Sem grade detalhada: assume rendimento médio (tamanho M) para o total.
    return ceilToDecimals(totalQuantity * baseYield, 1);
  }

  const meters = sizes.reduce((sum, size) => {
    const qty = sizeBreakdown[size] ?? 0;
    return sum + qty * baseYield * SIZE_YIELD_MULTIPLIER[size];
  }, 0);

  return ceilToDecimals(meters, 1);
}

/**
 * Calcula a lista de insumos recomendada para um pedido de customização.
 * Pura (sem I/O) — fácil de testar e de reutilizar tanto no modal quanto
 * em qualquer outro ponto do app que precise da mesma conta.
 */
export function calculateRequirements(
  productType: ProductType,
  totalQuantity: number,
  sizeBreakdown: SizeBreakdown
): MaterialEstimate[] {
  if (totalQuantity <= 0) return [];

  const fabricPerPiece = FABRIC_YIELD_PER_PIECE[productType];
  const fabricMeters = calculateFabricMeters(productType, sizeBreakdown, totalQuantity);

  const printRolls = Math.ceil(totalQuantity / PIECES_PER_PRINT_ROLL);

  // Tinta pigmentada: ~4g por estampa média, embalagem de 1L (≈1000g) atende ~250 peças.
  const inkKg = ceilToDecimals((totalQuantity * 4) / 1000, 1);

  return [
    {
      key: "tecido",
      label: `Malha para ${PRODUCT_TYPE_LABEL[productType]}`,
      quantity: fabricMeters,
      unit: "metro",
      note: `~${fabricPerPiece.toFixed(2)}m/peça (tamanho M) × ${totalQuantity} peças, ajustado por tamanho`,
    },
    {
      key: "filme_estampa",
      label: "Filme DTF / Papel Sublimático (bobinas)",
      quantity: printRolls,
      unit: "bobina",
      note: `1 bobina cobre ~${PIECES_PER_PRINT_ROLL} peças, conforme a área de estampa`,
    },
    {
      key: "tinta",
      label: "Tinta Sublimática / Pigmentada Têxtil",
      quantity: inkKg,
      unit: "kg",
      note: "Estimativa para acabamentos e retoques",
    },
    {
      key: "etiqueta",
      label: "Etiquetas / Tags de Acabamento",
      quantity: totalQuantity,
      unit: "un",
      note: "1 por peça",
    },
    {
      key: "embalagem",
      label: "Sacos Plásticos para Embalagem",
      quantity: totalQuantity,
      unit: "un",
      note: "1 por peça",
    },
  ];
}

/** @deprecated Use `calculateRequirements`. Mantido para compatibilidade. */
export const estimateMaterials = (input: MaterialEstimatorInput): MaterialEstimate[] =>
  calculateRequirements(input.productType, input.totalQuantity, input.sizeBreakdown);

/** Soma a grade de tamanhos num total de peças — usado pelo Estúdio de Customização. */
export function sumSizeBreakdown(breakdown: SizeBreakdown): number {
  return Object.values(breakdown).reduce((sum, qty) => sum + (qty ?? 0), 0);
}

/** Associa cada linha estimada a um produto do catálogo por palavra-chave no nome. */
export const CATALOG_MATCH_KEYWORDS: Record<MaterialEstimate["key"], string[]> = {
  tecido: ["malha"],
  filme_estampa: ["filme dtf", "dtf", "papel sublimático", "sublimático"],
  tinta: ["tinta"],
  etiqueta: ["etiqueta", "tag"],
  embalagem: ["saco", "embalagem", "zip lock"],
};

export interface MaterialRequirement extends MaterialEstimate {
  /** ID do produto do catálogo que atende este insumo, ou `null` se nada casar. */
  productId: string | null;
  productName: string | null;
}

/**
 * Ponte Customizador → Carrinho de Insumos.
 *
 * Calcula os insumos necessários para a grade atual, casa cada linha com
 * um produto do catálogo (`useProducts`) e expõe `addMaterialsToCart()`
 * para jogar tudo no carrinho (`cart_items`) com uma única chamada.
 */
export function useMaterialEstimator(input: MaterialEstimatorInput) {
  const { data: products, isLoading: loadingProducts } = useProducts();
  const addToCart = useAddToCart();

  const requirements: MaterialRequirement[] = useMemo(() => {
    const base = calculateRequirements(input.productType, input.totalQuantity, input.sizeBreakdown);
    return base.map((item) => {
      const keywords = CATALOG_MATCH_KEYWORDS[item.key];
      const match = products?.find((p) => keywords.some((kw) => p.name.toLowerCase().includes(kw)));
      return { ...item, productId: match?.id ?? null, productName: match?.name ?? null };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input.productType, input.totalQuantity, JSON.stringify(input.sizeBreakdown), products]);

  const unmatchedCount = requirements.filter((r) => !r.productId).length;

  /** Envia todos os insumos casados com o catálogo para `cart_items` de uma vez. */
  const addMaterialsToCart = () => {
    const entries = requirements
      .filter((r): r is MaterialRequirement & { productId: string } => r.productId !== null)
      .map((r) => ({ productId: r.productId, quantity: r.quantity }));

    if (entries.length === 0) {
      return Promise.reject(new Error("Nenhum insumo correspondente encontrado no catálogo."));
    }

    return addToCart.mutateAsync(entries);
  };

  return {
    requirements,
    unmatchedCount,
    addMaterialsToCart,
    isLoadingCatalog: loadingProducts,
    isAdding: addToCart.isPending,
  };
}
