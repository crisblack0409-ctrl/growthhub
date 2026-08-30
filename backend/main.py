"""
ConfexBrasil — Motor Inteligente da Confecção (FastAPI)
==========================================================

API Python complementar ao frontend Vite/React (`/src`), responsável por
tudo que é pesado demais ou não faz sentido rodar no navegador:

    - Processamento de imagem (remoção de fundo do logo do cliente).
    - Cálculo de nesting (metragem de tecido, área de estampa, aviamentos).
    - Geração de ficha técnica / ordem de produção em PDF.
    - Recepção de webhooks de leads (ManyChat/WhatsApp).

Rodar localmente:
    uvicorn main:app --reload --port 8000

Deploy sugerido: Railway, Render ou Fly.io (qualquer host com runtime
Python persistente) — não recomendado como função serverless "cold start"
por causa do modelo ONNX do `rembg` (~176 MB, carregado sob demanda mas
melhor mantido "quente" num processo de longa duração). Ver `render.yaml`
/ `Procfile` de exemplo no README do backend.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.studio import router as studio_router
from api.webhooks import router as webhooks_router

ALLOWED_ORIGINS = [
    "https://www.confexbrasil.com.br",
    "https://confexbrasil.com.br",
    "http://localhost:5173",  # Vite dev server
]

app = FastAPI(
    title="ConfexBrasil API",
    description="Motor de processamento de imagem, nesting e ficha técnica do Estúdio 3D.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

app.include_router(studio_router)
app.include_router(webhooks_router)


@app.get("/health")
async def health_check():
    """Usado por Railway/Render/uptime monitors para checar se o processo está vivo."""
    return {"status": "ok", "service": "confexbrasil-api"}
