"""
API do Estúdio 3D — pontes HTTP para os serviços de processamento de logo,
cálculo de insumos (nesting) e geração de ficha técnica.

Consumido pelo `ProductStudio3D.tsx` no frontend:
    - upload de logo antes de aplicar o `<Decal />` → `POST /api/logo/process`
    - botão "⚡ Calcular Insumos & Gerar Ordem" → `POST /api/nesting/calculate`
      seguido de `POST /api/techpack/generate` quando o usuário confirma.
"""

from __future__ import annotations

import base64

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field

from services.image_processor import process_logo_bytes
from services.nesting_calculator import (
    NestingResult,
    PrintSpec,
    PrintSpot,
    ProductType,
    Size,
    SizeBreakdown,
    run_nesting_calculation,
)
from services.techpack_generator import TechpackRenderImages, generate_techpack_pdf

router = APIRouter(prefix="/api", tags=["studio"])


# ---------------------------------------------------------------------------
# POST /api/logo/process
# ---------------------------------------------------------------------------


@router.post("/logo/process")
async def process_logo(
    file: UploadFile = File(...),
    remove_background: bool = Form(default=True),
):
    if file.content_type not in {"image/png", "image/jpeg", "image/webp"}:
        raise HTTPException(
            status_code=422,
            detail="Formato não suportado — envie PNG, JPG ou WEBP.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=422, detail="Arquivo vazio.")

    try:
        processed = process_logo_bytes(raw_bytes, remove_background=remove_background)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=422, detail=f"Não foi possível processar a imagem: {exc}") from exc

    return Response(
        content=processed.png_bytes,
        media_type="image/png",
        headers={
            "X-Logo-Width": str(processed.width),
            "X-Logo-Height": str(processed.height),
            "X-Background-Removed": str(processed.had_background_removed).lower(),
        },
    )


# ---------------------------------------------------------------------------
# POST /api/nesting/calculate
# ---------------------------------------------------------------------------


class PrintSpecPayload(BaseModel):
    spot: PrintSpot
    scale_multiplier: float = Field(default=1.0, ge=0.1, le=5.0)


class NestingRequest(BaseModel):
    product_type: ProductType
    size_breakdown: dict[Size, int]
    print_spec: PrintSpecPayload | None = None
    enfesto_margin: float = Field(default=0.04, ge=0.03, le=0.05)


class AviamentosPayload(BaseModel):
    etiquetas_tag: int
    etiquetas_gola: int
    sacos_zip_lock: int


class NestingResponse(BaseModel):
    product_type: ProductType
    total_quantity: int
    enfesto_margin: float
    fabric_meters_raw: float
    fabric_meters_with_margin: float
    print_area_cm2_per_piece: float
    print_area_total_m2: float
    aviamentos: AviamentosPayload
    breakdown_by_size: dict[str, int]

    @staticmethod
    def from_result(result: NestingResult) -> "NestingResponse":
        return NestingResponse(
            product_type=result.product_type,
            total_quantity=result.total_quantity,
            enfesto_margin=result.enfesto_margin,
            fabric_meters_raw=result.fabric_meters_raw,
            fabric_meters_with_margin=result.fabric_meters_with_margin,
            print_area_cm2_per_piece=result.print_area_cm2_per_piece,
            print_area_total_m2=result.print_area_total_m2,
            aviamentos=AviamentosPayload(
                etiquetas_tag=result.aviamentos.etiquetas_tag,
                etiquetas_gola=result.aviamentos.etiquetas_gola,
                sacos_zip_lock=result.aviamentos.sacos_zip_lock,
            ),
            breakdown_by_size=result.breakdown_by_size,
        )


def _run_nesting(payload: NestingRequest) -> NestingResult:
    size_breakdown = SizeBreakdown(quantities=payload.size_breakdown)
    print_spec = (
        PrintSpec(spot=payload.print_spec.spot, scale_multiplier=payload.print_spec.scale_multiplier)
        if payload.print_spec
        else None
    )
    try:
        return run_nesting_calculation(
            payload.product_type,
            size_breakdown,
            print_spec=print_spec,
            enfesto_margin=payload.enfesto_margin,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/nesting/calculate", response_model=NestingResponse)
async def calculate_nesting(payload: NestingRequest) -> NestingResponse:
    result = _run_nesting(payload)
    return NestingResponse.from_result(result)


# ---------------------------------------------------------------------------
# POST /api/techpack/generate
# ---------------------------------------------------------------------------


class TechpackRequest(NestingRequest):
    order_reference: str | None = None
    client_name: str | None = None
    front_render_base64: str | None = Field(
        default=None, description="PNG renderizado pelo Canvas 3D (frente), em base64 sem prefixo data:."
    )
    back_render_base64: str | None = Field(
        default=None, description="PNG renderizado pelo Canvas 3D (costas), em base64 sem prefixo data:."
    )


def _decode_base64_png(value: str | None) -> bytes | None:
    if not value:
        return None
    try:
        return base64.b64decode(value)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=422, detail=f"Imagem base64 inválida: {exc}") from exc


@router.post("/techpack/generate")
async def generate_techpack(payload: TechpackRequest):
    result = _run_nesting(payload)

    images = TechpackRenderImages(
        front_png=_decode_base64_png(payload.front_render_base64),
        back_png=_decode_base64_png(payload.back_render_base64),
    )

    pdf_bytes = generate_techpack_pdf(
        result,
        order_reference=payload.order_reference,
        client_name=payload.client_name,
        images=images,
    )

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="ficha-tecnica.pdf"'},
    )
