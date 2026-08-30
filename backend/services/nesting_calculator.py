"""
Serviço de Cálculo de Matéria-Prima & Rendimento (Nesting)
===========================================================

Recebe o tipo de peça + a grade de tamanhos escolhida no Estúdio 3D e
estima o consumo real de matéria-prima para gerar a lista de compra e
alimentar a Ficha Técnica (`techpack_generator.py`).

Este módulo é puro (sem I/O) de propósito — pode ser testado e chamado
diretamente por qualquer rota ou script, sem precisar subir o FastAPI.

Regras de negócio (ajustar conforme rendimento real medido em produção):
    - "Enfesto" é o empilhamento de camadas de tecido cortadas de uma vez;
      a margem de segurança (3%-5%) cobre perda de risco/corte e pontas de
      rolo — aplicamos por padrão 4% (meio do intervalo pedido).
    - A área de estampa (DTF/sublimação) depende de onde o cliente
      posicionou o logo no Estúdio 3D (`peito-esquerdo`, `frente-central`,
      `costas`, `manga`) e da escala escolhida — replica os presets de
      `Garment3D.tsx` no frontend para os dois lados baterem.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum


class ProductType(str, Enum):
    TSHIRT_DRYFIT = "tshirt_dryfit"
    OVERSIZED_STREETWEAR = "oversized_streetwear"
    POLO = "polo"
    HOODIE = "hoodie"
    JAQUETA_CORTA_VENTO = "jaqueta_corta_vento"
    REGATA = "regata"
    JOGGER = "jogger"
    BONE = "bone"


class Size(str, Enum):
    PP = "PP"
    P = "P"
    M = "M"
    G = "G"
    GG = "GG"
    XGG = "XGG"


class PrintSpot(str, Enum):
    PEITO_ESQUERDO = "peito-esquerdo"
    FRENTE_CENTRAL = "frente-central"
    COSTAS = "costas"
    MANGA = "manga"


# ---- Rendimento de tecido (metros lineares por peça, tamanho M, tecido ~1,60m de largura) ----
FABRIC_METERS_PER_PIECE: dict[ProductType, float] = {
    ProductType.TSHIRT_DRYFIT: 0.75,
    ProductType.OVERSIZED_STREETWEAR: 1.05,
    ProductType.POLO: 0.85,
    ProductType.HOODIE: 1.65,
    ProductType.JAQUETA_CORTA_VENTO: 1.45,
    ProductType.REGATA: 0.55,
    ProductType.JOGGER: 1.55,
    ProductType.BONE: 0.20,
}

SIZE_MULTIPLIER: dict[Size, float] = {
    Size.PP: 0.85,
    Size.P: 0.92,
    Size.M: 1.0,
    Size.G: 1.08,
    Size.GG: 1.18,
    Size.XGG: 1.32,
}

# ---- Área de estampa por região, em cm², na escala 100% (preset "frente-central" como base) ----
PRINT_SPOT_BASE_AREA_CM2: dict[PrintSpot, float] = {
    PrintSpot.PEITO_ESQUERDO: 100.0,   # ~10x10cm — estampa pequena de peito
    PrintSpot.FRENTE_CENTRAL: 900.0,   # ~30x30cm — estampa grande central
    PrintSpot.COSTAS: 1225.0,          # ~35x35cm — estampa grande de costas
    PrintSpot.MANGA: 64.0,             # ~8x8cm — estampa pequena de manga
}

DEFAULT_ENFESTO_MARGIN = 0.04  # 4% — meio do intervalo de 3% a 5% pedido
MIN_ENFESTO_MARGIN = 0.03
MAX_ENFESTO_MARGIN = 0.05

# ---- Aviamentos: peças que levam gola/etiqueta de gola (tag interna sempre é 1 por peça) ----
_HAS_COLLAR_LABEL: set[ProductType] = {
    ProductType.TSHIRT_DRYFIT,
    ProductType.OVERSIZED_STREETWEAR,
    ProductType.POLO,
    ProductType.HOODIE,
    ProductType.JAQUETA_CORTA_VENTO,
    ProductType.REGATA,
}


@dataclass
class SizeBreakdown:
    quantities: dict[Size, int] = field(default_factory=dict)

    @property
    def total(self) -> int:
        return sum(self.quantities.values())

    def items(self):
        return self.quantities.items()


@dataclass
class PrintSpec:
    """Estampa aplicada, no formato que sai do Estúdio 3D (slider de escala do usuário)."""

    spot: PrintSpot
    scale_multiplier: float = 1.0  # slider "Escala" do ProductStudio3D (0.5x–2x)


@dataclass
class AviamentosBreakdown:
    etiquetas_tag: int
    etiquetas_gola: int
    sacos_zip_lock: int


@dataclass
class NestingResult:
    product_type: ProductType
    total_quantity: int
    enfesto_margin: float
    fabric_meters_raw: float
    fabric_meters_with_margin: float
    print_area_cm2_per_piece: float
    print_area_total_m2: float
    aviamentos: AviamentosBreakdown
    breakdown_by_size: dict[str, int]


def validate_enfesto_margin(margin: float) -> float:
    if margin < MIN_ENFESTO_MARGIN or margin > MAX_ENFESTO_MARGIN:
        raise ValueError(
            f"Margem de enfesto deve estar entre {MIN_ENFESTO_MARGIN:.0%} e "
            f"{MAX_ENFESTO_MARGIN:.0%} (recebido: {margin:.2%})."
        )
    return margin


def calculate_fabric_consumption(
    product_type: ProductType,
    size_breakdown: SizeBreakdown,
    *,
    enfesto_margin: float = DEFAULT_ENFESTO_MARGIN,
) -> tuple[float, float]:
    """Retorna (metros_lineares_brutos, metros_lineares_com_margem_de_enfesto)."""
    validate_enfesto_margin(enfesto_margin)
    base_yield = FABRIC_METERS_PER_PIECE[product_type]

    raw_total = sum(
        base_yield * SIZE_MULTIPLIER[size] * qty for size, qty in size_breakdown.items() if qty > 0
    )
    with_margin = raw_total * (1 + enfesto_margin)
    return round(raw_total, 3), round(with_margin, 3)


def calculate_print_area(
    print_spec: PrintSpec | None,
    total_quantity: int,
) -> tuple[float, float]:
    """
    Retorna (área_cm²_por_peça, área_total_m²) de filme DTF/papel sublimático.
    Sem estampa (print_spec=None) retorna (0, 0) — peça lisa, sem custo de decal.
    """
    if print_spec is None or total_quantity <= 0:
        return 0.0, 0.0

    base_area = PRINT_SPOT_BASE_AREA_CM2[print_spec.spot]
    # Área escala com o quadrado do fator de escala (largura x altura crescem juntas).
    area_per_piece_cm2 = base_area * (print_spec.scale_multiplier**2)
    total_cm2 = area_per_piece_cm2 * total_quantity
    total_m2 = total_cm2 / 10_000

    return round(area_per_piece_cm2, 1), round(total_m2, 3)


def calculate_aviamentos(product_type: ProductType, total_quantity: int) -> AviamentosBreakdown:
    """Etiquetas e embalagem — 1 unidade de cada por peça, exceto gola (só quem tem gola)."""
    return AviamentosBreakdown(
        etiquetas_tag=total_quantity,
        etiquetas_gola=total_quantity if product_type in _HAS_COLLAR_LABEL else 0,
        sacos_zip_lock=total_quantity,
    )


def run_nesting_calculation(
    product_type: ProductType,
    size_breakdown: SizeBreakdown,
    *,
    print_spec: PrintSpec | None = None,
    enfesto_margin: float = DEFAULT_ENFESTO_MARGIN,
) -> NestingResult:
    """Ponto de entrada único — usado pela rota da API e pelo gerador de ficha técnica."""
    total_quantity = size_breakdown.total
    if total_quantity <= 0:
        raise ValueError("Grade de tamanhos vazia — informe ao menos 1 peça.")

    raw_meters, margin_meters = calculate_fabric_consumption(
        product_type, size_breakdown, enfesto_margin=enfesto_margin
    )
    area_per_piece, area_total_m2 = calculate_print_area(print_spec, total_quantity)
    aviamentos = calculate_aviamentos(product_type, total_quantity)

    return NestingResult(
        product_type=product_type,
        total_quantity=total_quantity,
        enfesto_margin=enfesto_margin,
        fabric_meters_raw=raw_meters,
        fabric_meters_with_margin=margin_meters,
        print_area_cm2_per_piece=area_per_piece,
        print_area_total_m2=area_total_m2,
        aviamentos=aviamentos,
        breakdown_by_size={size.value: qty for size, qty in size_breakdown.items() if qty > 0},
    )
