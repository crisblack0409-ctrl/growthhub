"""
Serviço de Processamento de Imagens & Decals
=============================================

Recebe uploads de logotipos/estampas do cliente e devolve um PNG
transparente, otimizado, pronto para ser aplicado como `<Decal />` no
Estúdio 3D (ver `ProductStudio3D.tsx` no frontend).

Pipeline:
    1. Carrega os bytes recebidos com Pillow, normaliza para RGBA.
    2. Remove o fundo (branco/sólido/qualquer fundo) com `rembg`
       (modelo `u2net`, indicado para logos/objetos com contorno definido —
       roda melhor que `u2netp` em qualidade, com custo de CPU aceitável
       para uploads pontuais de logo).
    3. Recorta (crop) a área transparente sobrante ao redor do desenho,
       para o decal não ficar com uma margem vazia enorme.
    4. Redimensiona mantendo proporção para caber num quadrado de
       `TARGET_SIZE_PX`, define `dpi=(300, 300)` nos metadados (o pedido
       de "resolução 300 DPI" é sobre a densidade gravada no arquivo —
       útil para quem depois manda a mesma arte pra impressão física via
       DTF —, não sobre re-upscaling: nunca inventamos pixels que a
       imagem original não tinha).
    5. Salva como PNG otimizado (paleta comprimida quando possível).

Notas de operação:
    - O primeiro uso baixa o modelo ONNX do `u2net` (~176 MB) e cacheia em
      `~/.u2net`. Isso exige acesso de rede de saída na primeira chamada —
      garanta que o ambiente de deploy libere esse download (ou empacote o
      modelo previamente na imagem Docker para evitar cold start lento).
    - Function pura o suficiente para ser testada sem subir a API: veja
      `process_logo_bytes`.
"""

from __future__ import annotations

import io
from dataclasses import dataclass

from PIL import Image

TARGET_SIZE_PX = 2048  # lado do quadrado final — nítido o bastante para DTF/sublimação
TARGET_DPI = (300, 300)
_ALPHA_THRESHOLD = 8  # pixels com alpha <= isso são considerados "vazios" pro crop


@dataclass
class ProcessedLogo:
    png_bytes: bytes
    width: int
    height: int
    had_background_removed: bool


_REMBG_MODEL_NAME = "u2net"  # ~176MB — fixamos o modelo explicitamente: a
# versão instalada do rembg (>=2.0.81) mudou o modelo padrão implícito para
# "bria-rmbg-2.0" (~1GB, licença não-comercial e MUITO mais lento em CPU).
# u2net é o modelo generalista clássico do próprio projeto, leve o
# suficiente para manter o upload de logo com resposta em segundos.

_session_cache: dict[str, "object"] = {}


def _get_rembg_session():
    """Sessão ONNX cacheada em memória — evita recarregar o modelo a cada request."""
    from rembg import new_session  # type: ignore[import-untyped]

    if _REMBG_MODEL_NAME not in _session_cache:
        _session_cache[_REMBG_MODEL_NAME] = new_session(_REMBG_MODEL_NAME)
    return _session_cache[_REMBG_MODEL_NAME]


def _lazy_remove_background(image: Image.Image) -> Image.Image:
    """
    Import tardio de `rembg` — carregar o runtime ONNX custa ~1-2s e só faz
    sentido pagar esse custo quando a rota realmente processa uma imagem
    (evita atrasar o boot do servidor FastAPI / cold start serverless).
    """
    from rembg import remove  # type: ignore[import-untyped]

    return remove(image, session=_get_rembg_session())


def _crop_to_content(image: Image.Image) -> Image.Image:
    """Recorta a moldura transparente ao redor do desenho, se houver."""
    if image.mode != "RGBA":
        image = image.convert("RGBA")

    alpha = image.getchannel("A")
    # bbox() em uma máscara binarizada evita recortar por causa de pixels
    # quase-transparentes de anti-aliasing na borda.
    mask = alpha.point(lambda a: 255 if a > _ALPHA_THRESHOLD else 0)
    bbox = mask.getbbox()
    if bbox is None:
        return image  # imagem inteiramente transparente — nada a recortar
    return image.crop(bbox)


def _fit_to_square(image: Image.Image, size: int) -> Image.Image:
    """Redimensiona mantendo proporção e centraliza num canvas quadrado transparente."""
    working = image.copy()
    working.thumbnail((size, size), Image.LANCZOS)

    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    offset = ((size - working.width) // 2, (size - working.height) // 2)
    canvas.paste(working, offset, working if working.mode == "RGBA" else None)
    return canvas


def process_logo_bytes(
    raw_bytes: bytes,
    *,
    remove_background: bool = True,
    target_size: int = TARGET_SIZE_PX,
) -> ProcessedLogo:
    """
    Processa os bytes de um upload de logo/estampa e devolve um PNG
    transparente pronto para decal.

    `remove_background=False` é útil quando o cliente já sobe um PNG com
    transparência de propósito (ex: arte já tratada por um designer) — só
    fazemos o recorte/otimização, sem rodar o modelo de segmentação.
    """
    image = Image.open(io.BytesIO(raw_bytes))
    image = image.convert("RGBA")

    had_bg_removed = False
    if remove_background:
        image = _lazy_remove_background(image)
        had_bg_removed = True

    image = _crop_to_content(image)
    image = _fit_to_square(image, target_size)

    buffer = io.BytesIO()
    image.save(buffer, format="PNG", optimize=True, dpi=TARGET_DPI)
    png_bytes = buffer.getvalue()

    return ProcessedLogo(
        png_bytes=png_bytes,
        width=image.width,
        height=image.height,
        had_background_removed=had_bg_removed,
    )
