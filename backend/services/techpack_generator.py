"""
Serviço de Ficha Técnica Automatizada (Ordem de Produção)
===========================================================

Gera o PDF vetorial da ordem de produção a partir do resultado do
`nesting_calculator.py`: tabela de medidas/grade, consumo total de
materiais e código do pedido. Opcionalmente embute a foto renderizada em
3D da peça (frente e costas), gerada no browser pelo Estúdio 3D e enviada
como PNG pelo frontend (`canvas.toDataURL()` → upload).

Escolhemos `reportlab` em vez de `WeasyPrint`: reportlab é puro Python
(sem dependência de bibliotecas nativas do sistema como Pango/Cairo/GTK),
o que o torna muito mais simples de rodar em qualquer ambiente de deploy
(containers slim, serverless) sem passos extras de instalação de SO. Se o
time preferir compor o layout em HTML/CSS no futuro, `WeasyPrint` é um
substituto direto — a assinatura de `generate_techpack_pdf` abaixo não
muda.
"""

from __future__ import annotations

import io
from dataclasses import dataclass
from datetime import datetime, timezone

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.platypus import (
    Image as RLImage,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet

from services.nesting_calculator import NestingResult

# ---- Paleta "Dark Industrial" adaptada para impressão (fundo branco, acentos de marca) ----
_BRAND_ORANGE = colors.HexColor("#FF6B00")
_INK = colors.HexColor("#0B0C10")
_MUTED = colors.HexColor("#64748B")
_BORDER = colors.HexColor("#E2E8F0")


@dataclass
class TechpackRenderImages:
    """PNGs (bytes) renderizados pelo Estúdio 3D no navegador, se disponíveis."""

    front_png: bytes | None = None
    back_png: bytes | None = None


def _order_code(product_type: str, created_at: datetime) -> str:
    prefix = product_type.upper().replace("_", "")[:6]
    return f"CB-{prefix}-{created_at.strftime('%y%m%d-%H%M')}"


def _build_styles():
    styles = getSampleStyleSheet()
    styles.add(
        ParagraphStyle(
            "TechpackTitle",
            parent=styles["Title"],
            textColor=_INK,
            fontSize=20,
            spaceAfter=2,
        )
    )
    styles.add(
        ParagraphStyle(
            "TechpackSubtitle",
            parent=styles["Normal"],
            textColor=_MUTED,
            fontSize=10,
        )
    )
    styles.add(
        ParagraphStyle(
            "SectionHeader",
            parent=styles["Heading2"],
            textColor=_BRAND_ORANGE,
            fontSize=13,
            spaceBefore=14,
            spaceAfter=6,
        )
    )
    return styles


def _render_images_row(images: TechpackRenderImages, styles) -> list:
    flow = []
    cells = []
    for label, png in (("Frente", images.front_png), ("Costas", images.back_png)):
        if not png:
            continue
        img = RLImage(io.BytesIO(png), width=6.5 * cm, height=6.5 * cm)
        cells.append([img, Paragraph(label, styles["TechpackSubtitle"])])

    if not cells:
        return flow

    table_data = [[c[0] for c in cells], [c[1] for c in cells]]
    table = Table(table_data, colWidths=[6.8 * cm] * len(cells))
    table.setStyle(
        TableStyle(
            [
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ]
        )
    )
    flow.append(table)
    flow.append(Spacer(1, 0.4 * cm))
    return flow


def generate_techpack_pdf(
    result: NestingResult,
    *,
    order_reference: str | None = None,
    client_name: str | None = None,
    images: TechpackRenderImages | None = None,
) -> bytes:
    """Gera o PDF da ficha técnica/ordem de produção e devolve os bytes prontos pra download."""
    created_at = datetime.now(timezone.utc)
    code = order_reference or _order_code(result.product_type.value, created_at)
    styles = _build_styles()

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        topMargin=1.6 * cm,
        bottomMargin=1.6 * cm,
        leftMargin=1.8 * cm,
        rightMargin=1.8 * cm,
        title=f"Ficha Técnica {code}",
    )

    story: list = []

    story.append(Paragraph("ConfexBrasil — Ficha Técnica de Produção", styles["TechpackTitle"]))
    story.append(
        Paragraph(
            f"Pedido <b>{code}</b> · Gerado em "
            f"{created_at.strftime('%d/%m/%Y às %H:%M UTC')}"
            + (f" · Cliente: {client_name}" if client_name else ""),
            styles["TechpackSubtitle"],
        )
    )
    story.append(Spacer(1, 0.5 * cm))

    if images:
        story.extend(_render_images_row(images, styles))

    story.append(Paragraph("Grade de Tamanhos", styles["SectionHeader"]))
    grade_rows = [["Tamanho", "Quantidade"]]
    for size, qty in result.breakdown_by_size.items():
        grade_rows.append([size, str(qty)])
    grade_rows.append(["Total", str(result.total_quantity)])

    grade_table = Table(grade_rows, colWidths=[6 * cm, 6 * cm])
    grade_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), _INK),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.5, _BORDER),
                ("ROWBACKGROUNDS", (0, 1), (-1, -2), [colors.white, colors.HexColor("#F8FAFC")]),
                ("ALIGN", (1, 0), (1, -1), "CENTER"),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(grade_table)

    story.append(Paragraph("Consumo de Materiais", styles["SectionHeader"]))
    material_rows = [
        ["Item", "Consumo estimado"],
        ["Tecido (metros lineares, bruto)", f"{result.fabric_meters_raw:.2f} m"],
        [
            f"Tecido com margem de enfesto ({result.enfesto_margin:.0%})",
            f"{result.fabric_meters_with_margin:.2f} m",
        ],
        ["Área de estampa (DTF/sublimação) por peça", f"{result.print_area_cm2_per_piece:.1f} cm²"],
        ["Área total de filme/papel de estampa", f"{result.print_area_total_m2:.2f} m²"],
        ["Etiquetas de composição (tag interna)", f"{result.aviamentos.etiquetas_tag} un"],
        ["Etiquetas de gola", f"{result.aviamentos.etiquetas_gola} un"],
        ["Sacos zip lock (embalagem individual)", f"{result.aviamentos.sacos_zip_lock} un"],
    ]
    material_table = Table(material_rows, colWidths=[10 * cm, 6 * cm])
    material_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), _INK),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.5, _BORDER),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("ALIGN", (1, 0), (1, -1), "CENTER"),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(material_table)

    story.append(Spacer(1, 0.8 * cm))
    story.append(
        Paragraph(
            "Documento gerado automaticamente pelo Estúdio 3D da ConfexBrasil. "
            "Valores de consumo são estimativas de nesting — confirmar contra o "
            "encaixe real no plano de corte antes de fechar a compra final de insumos.",
            styles["TechpackSubtitle"],
        )
    )

    doc.build(story)
    return buffer.getvalue()
