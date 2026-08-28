# GrowthHub — Plataforma B2B por Assinatura
## Especificação Técnica & Arquitetura

> Hub de Automação & Vendas + Estúdio Visual de Customização + Área de Membros, para pequenos/médios empreendedores, indústrias leves e confecções.

---

## 1. Visão Geral

Três pilares unificados num só shell de aplicação (SPA autenticada, multi-tenant):

1. **Hub de Automação & Vendas** — Kanban de leads, webhooks WhatsApp/Instagram (via ManyChat), CRM leve.
2. **Estúdio Visual & Customizador** — canvas interativo para estampas/moldes/uniformes, exportação de ficha técnica.
3. **Área de Membros** — templates, roteiros, manuais, atualizados mensalmente, com controle por plano.

Cada tenant (empresa assinante) tem seus próprios usuários, leads, pedidos e assinatura — isolados via Row Level Security (RLS) no Postgres (Supabase).

---

## 2. Design System

**Atmosfera:** clean, acolhedora, funcional — referência Linear/Notion/Stripe. Sem excesso de bordas fortes, sem cinza corporativo frio.

**Tokens de cor** (ver `tailwind.config.js` e `src/styles/tokens.css`):

- Fundo claro: `#F8F9FA` (app background), `#FFFFFF` (cards)
- Sombra padrão de card: `0 4px 20px rgba(0,0,0,0.04)`
- Primária: `#2563EB` (ações principais) / `#1E293B` (texto/headers sóbrios)
- Sucesso/conversão: `#10B981` (esmeralda)
- Destaque/ação secundária: `#F97316` (laranja suave)
- Texto: `#0F172A` (alto contraste), `#64748B` (secundário)
- Bordas: `#E2E8F0`

**Tipografia:** Inter (variável), pesos 400/500/600/700. Escala: 12/14/16/20/24/32/40.

**Microinterações:**
- Transições de 150–200ms em hover/focus (`transition-colors`, `transition-shadow`)
- Toasts humanizados ("Tudo pronto! Seu lead foi qualificado com sucesso.") via `sonner` ou componente próprio
- Troca de abas sem reload (client-side routing + estado preservado)
- Skeleton loaders em vez de spinners genéricos onde fizer sentido

**Componentes base:** Radix UI primitives + Shadcn UI (Button, Dialog, DropdownMenu, Tabs, Toast, Tooltip, Sheet para painéis laterais).

---

## 3. Arquitetura Técnica

```
Cliente (React/Vite + TS)
   │  Tailwind CSS + Radix/Shadcn
   │  Fabric.js (Estúdio de Customização)
   │  TanStack Query (cache/data-fetching)
   ▼
Supabase (Postgres + Auth JWT + RLS + Storage + Realtime)
   ▲
   │  Webhooks assíncronos
Cloud Run / Cloud Functions (Node.js, Express-like handlers)
   │  - Recepção ManyChat / Meta Graph API
   │  - Normalização de payload → CRM
   │  - Fila leve (Cloud Tasks / Pub-Sub) para retry
   ▼
Stripe / Asaas (assinaturas recorrentes, webhooks de cobrança)
```

**Decisões-chave:**
- Auth e dados relacionais no Supabase evitam reinventar multi-tenancy: RLS por `tenant_id` em toda tabela.
- Webhooks isolados em Cloud Functions (não no mesmo processo do front) para resiliência e escala independente — picos de tráfego de ManyChat não afetam o app.
- Fabric.js escolhido sobre Konva por: manipulação de objetos vetoriais (moldes/estampas) com serialização JSON nativa (`canvas.toJSON()`), essencial para reabrir pedidos e gerar ficha técnica de produção.
- TanStack Query para cache do Kanban/leads com invalidação via Supabase Realtime (canal `leads:tenant_id`).

---

## 4. Fluxo de Telas

### 4.1 Dashboard Principal
- Cards de resumo: faturamento do mês, leads capturados, pedidos em andamento
- Atalhos: "Abrir Estúdio de Criação", "Ver Leads Quentes", "Baixar Templates do Mês"
- Feed de atividade recente (últimos webhooks/eventos)

### 4.2 Pipeline de Leads (Kanban)
- Colunas: Novo → Qualificado → Proposta Enviada → Fechado (drag-and-drop, `@dnd-kit`)
- Painel lateral (Sheet) com log de eventos de webhook por lead
- Editor de respostas rápidas / roteiros salvos por tenant

### 4.3 Estúdio de Customização (Canvas)
- Upload de logo/estampa → posicionamento livre sobre mockup de peça
- Seletor de tamanho/grade/cor em tempo real, sincronizado ao objeto ativo
- Exportação: PNG do mockup + JSON de especificação técnica (posição, escala, cores, grade)

### 4.4 Central de Recursos
- Grid de cards com filtro por categoria (Tráfego Pago / Gestão de Produção / Vendas B2B)
- Gate por plano (Básico/Pro/Enterprise) — item bloqueado mostra CTA de upgrade

### 4.5 Assinatura & Configurações
- Plano ativo, histórico de faturas (Stripe/Asaas), chaves de API/Webhook (regenerar, revogar)

---

## 5. Modelo de Dados (essencial)

```
tenants(id, name, plan, created_at)
users(id, tenant_id, email, role)
leads(id, tenant_id, name, phone, source, stage, created_at, updated_at)
lead_events(id, lead_id, tenant_id, payload_jsonb, received_at)
orders(id, tenant_id, lead_id, canvas_json, spec_pdf_url, status, created_at)
resources(id, category, title, plan_required, file_url, published_at)
subscriptions(id, tenant_id, provider, status, current_period_end)
webhook_keys(id, tenant_id, key_hash, created_at, revoked_at)
```

Toda tabela com `tenant_id` tem policy RLS: `tenant_id = auth.jwt() ->> 'tenant_id'`.

---

## 6. Escopo de Código Entregue

Ver pasta do projeto (`growthhub/`):

- `src/layouts/DashboardLayout.tsx` — shell com sidebar expansível + header
- `src/modules/customizer/CanvasStudio.tsx` — customizador Fabric.js
- `server/functions/webhooks/leadWebhook.ts` — endpoint de recepção ManyChat → CRM
- Config: `tailwind.config.js`, `package.json`, `vite.config.ts`, `tsconfig.json`
