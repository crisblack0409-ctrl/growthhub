# ConfexBrasil API (Python / FastAPI)

Backend complementar ao frontend Vite/React (pasta raiz do projeto). Cuida
do que é pesado demais pra rodar no navegador:

- **`services/image_processor.py`** — remove o fundo do logo do cliente
  (`rembg`, modelo `u2net`) e devolve um PNG transparente otimizado,
  pronto pro `<Decal />` do Estúdio 3D.
- **`services/nesting_calculator.py`** — calcula metragem de tecido (com
  margem de enfesto de 3%–5%), área de filme DTF/papel sublimático e
  aviamentos (tags, etiqueta de gola, saco zip lock) a partir do tipo de
  peça e da grade de tamanhos.
- **`services/techpack_generator.py`** — gera o PDF da ficha
  técnica/ordem de produção (grade, consumo de materiais, renders 3D
  opcionais).
- **`api/webhooks.py`** — recepção de leads (ManyChat/WhatsApp), paridade
  com `server/functions/webhooks/leadWebhook.ts` (Node) já existente.
- **`api/studio.py`** — junta os três serviços acima em rotas HTTP
  consumidas pelo `ProductStudio3D.tsx`.

## Rodando localmente

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate   # opcional, mas recomendado
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Teste rápido:

```bash
curl http://localhost:8000/health
```

Na primeira chamada a `/api/logo/process`, o `rembg` baixa o modelo
`u2net` (~176 MB) e cacheia em `~/.rembg` (ou `~/.u2net`, dependendo da
versão) — isso trava a *primeira* requisição por alguns segundos; as
seguintes usam o modelo já em memória (sessão cacheada em
`image_processor.py`).

## Variáveis de ambiente

| Variável | Uso |
|---|---|
| `SUPABASE_URL` | Só necessária para `/webhooks/leads/{tenant_id}` |
| `SUPABASE_SERVICE_ROLE_KEY` | Idem — **nunca** commitar, nunca expor no client |

Sem essas duas, todos os outros endpoints (`/api/logo/process`,
`/api/nesting/calculate`, `/api/techpack/generate`, `/health`) funcionam
normalmente — só o router de webhooks depende delas.

## Deploy em produção

Este backend **não** deve ir para a Vercel (que hospeda o frontend): a
Vercel roda Python só como função serverless com cold start curto, e o
modelo do `rembg` é grande demais / lento demais pra esse modelo de
execução. Use um host com processo Python persistente:

- **Railway** ou **Render** (mais simples): conecte o repositório, aponte
  o *root directory* para `backend/`, build command `pip install -r
  requirements.txt`, start command `uvicorn main:app --host 0.0.0.0 --port
  $PORT`.
- **Fly.io**: mesmo conceito, via `fly launch` com um `Dockerfile` simples
  (`FROM python:3.11-slim`, copiar `backend/`, `pip install -r
  requirements.txt`, `CMD ["uvicorn", "main:app", "--host", "0.0.0.0",
  "--port", "8080"]`).

Depois do deploy, atualize `ALLOWED_ORIGINS` em `main.py` se o domínio do
frontend mudar, e configure no frontend (`.env` da Vercel) uma variável
tipo `VITE_API_BASE_URL` apontando para a URL pública deste backend — o
`ProductStudio3D.tsx` ainda precisa ser conectado a essa URL (hoje ele só
calcula localmente no browser; a integração com estes endpoints Python é
o próximo passo quando vocês quiserem substituir o cálculo client-side
pelo motor Python).

## Testes manuais rápidos

```bash
# Cálculo de insumos
curl -X POST http://localhost:8000/api/nesting/calculate \
  -H "Content-Type: application/json" \
  -d '{"product_type":"hoodie","size_breakdown":{"P":10,"M":20,"G":15,"GG":5},
       "print_spec":{"spot":"frente-central","scale_multiplier":1.2}}'

# Ficha técnica em PDF
curl -X POST http://localhost:8000/api/techpack/generate \
  -H "Content-Type: application/json" \
  -d '{"product_type":"hoodie","size_breakdown":{"P":10,"M":20,"G":15,"GG":5},
       "client_name":"Loja Teste"}' \
  -o ficha-tecnica.pdf

# Remoção de fundo do logo
curl -X POST http://localhost:8000/api/logo/process \
  -F "file=@logo.png;type=image/png" \
  -F "remove_background=true" \
  -o logo-processado.png
```
