/** Dados de demonstração do Marketplace de Insumos, para quando o Supabase não está configurado. */

export interface Product {
  id: string;
  name: string;
  category: "blanks" | "tecidos" | "tintas_filmes" | "aviamentos" | "reposicao_maquinas" | "manutencao";
  basePriceCents: number;
  stockQty: number;
  unitOfMeasure: "un" | "metro" | "kg" | "bobina" | "pacote";
  minOrderQty: number;
  imageUrl: string | null;
  description: string;
}

export const MOCK_PRODUCTS: Product[] = [
  { id: "p1", name: "Blank Oversized 100% Algodão (branco)", category: "blanks", basePriceCents: 3990, stockQty: 500, unitOfMeasure: "un", minOrderQty: 5, imageUrl: null, description: "Camiseta oversized crua, gramatura 220g, pronta para estampa." },
  { id: "p2", name: "Blank Polo Piquet (branco)", category: "blanks", basePriceCents: 4590, stockQty: 300, unitOfMeasure: "un", minOrderQty: 5, imageUrl: null, description: "Polo piquet 100% algodão, ideal para uniformes corporativos." },
  { id: "p3", name: "Blank Camiseta Esportiva Dry Fit", category: "blanks", basePriceCents: 3290, stockQty: 400, unitOfMeasure: "un", minOrderQty: 10, imageUrl: null, description: "Tecido dry fit com proteção UV, ideal para uniformes esportivos." },
  { id: "p4", name: "Malha Algodão 30.1 Penteada (rolo)", category: "tecidos", basePriceCents: 2890, stockQty: 800, unitOfMeasure: "metro", minOrderQty: 5, imageUrl: null, description: "Malha para produção própria de camisetas, largura 1,60m." },
  { id: "p5", name: "Filme DTF (rolo 30cm x 10m)", category: "tintas_filmes", basePriceCents: 8990, stockQty: 60, unitOfMeasure: "bobina", minOrderQty: 1, imageUrl: null, description: "Filme para transferência DTF, alta durabilidade." },
  { id: "p6", name: "Bobina Papel Sublimático 100g (1,60m x 100m)", category: "tintas_filmes", basePriceCents: 45900, stockQty: 25, unitOfMeasure: "bobina", minOrderQty: 1, imageUrl: null, description: "Papel sublimático de alta transferência, 1,60m de largura x 100m." },
  { id: "p7", name: "Tinta Sublimática CMYK Alta Densidade (1L)", category: "tintas_filmes", basePriceCents: 18900, stockQty: 60, unitOfMeasure: "un", minOrderQty: 4, imageUrl: null, description: "Tinta sublimática de alta densidade de cor, kit CMYK, frascos de 1 litro." },
  { id: "p8", name: "Etiqueta Tecida Personalizada (100un)", category: "aviamentos", basePriceCents: 3490, stockQty: 250, unitOfMeasure: "un", minOrderQty: 1, imageUrl: null, description: "Etiquetas de gola tecidas, personalizáveis por marca." },
  { id: "p9", name: "Tags de Papel Cartão com Cordão (pacote 1000un)", category: "aviamentos", basePriceCents: 6490, stockQty: 120, unitOfMeasure: "pacote", minOrderQty: 1, imageUrl: null, description: "Pacote com 1.000 tags de papel cartão com cordão, prontas para personalização." },
  { id: "p10", name: "Saco Plástico para Embalagem (500un)", category: "aviamentos", basePriceCents: 5990, stockQty: 150, unitOfMeasure: "un", minOrderQty: 1, imageUrl: null, description: "Embalagem plástica transparente para expedição." },
  { id: "p11", name: "Resistência para Prensa Térmica 40x60", category: "reposicao_maquinas", basePriceCents: 12990, stockQty: 20, unitOfMeasure: "un", minOrderQty: 1, imageUrl: null, description: "Peça de reposição para prensas térmicas planas." },
  { id: "p12", name: "Tubo Laser CO2 80W/100W para Reposição", category: "manutencao", basePriceCents: 89900, stockQty: 8, unitOfMeasure: "un", minOrderQty: 1, imageUrl: null, description: "Tubo laser CO2 de reposição para máquinas de corte/gravação, 80W ou 100W." },
];

export interface CartLine {
  productId: string;
  quantity: number;
}

export const MOCK_TIER = "pro" as const;
