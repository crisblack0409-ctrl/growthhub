# GrowthHub

Plataforma B2B por assinatura — Hub de Automação & Vendas, Estúdio de Customização Visual e Área de Membros para pequenos/médios empreendedores, indústrias leves e confecções.

Ver **`SPEC.md`** para a especificação técnica completa (design system, arquitetura, modelo de dados, fluxo de telas).

**Status:** backend real no ar (Supabase, projeto `mcxztppqgrtmspjcdhyt`), com auth, RLS multi-tenant e todos os 5 módulos do front-end funcionando (dashboard, pipeline de leads, estúdio de customização, central de recursos, assinatura).

## Estrutura de pastas

```
growthhub/
├── SPEC.md                          # Especificação técnica completa
├── README.md
├── .env                              # Credenciais reais do Supabase (não versionar)
├── .env.example
├── package.json / tailwind.config.js / tsconfig.json / vite.config.ts / index.html
├── supabase/
│   └── migrations/
│       └── 0001_init.sql            # Schema completo + RLS (referência — já aplicado no projeto real)
├── src/
│   ├── main.tsx                     # Bootstrap React
│   ├── App.tsx                      # Rotas + portão de autenticação
│   ├── layouts/
│   │   ├── DashboardLayout.tsx      # Shell principal (sidebar + header)
│   │   ├── Sidebar.tsx              # Sidebar expansível
│   │   └── Header.tsx               # Cabeçalho humanizado (usuário logado + sair)
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── AuthScreen.tsx       # Login / cadastro
│   │   │   └── CreateTenantScreen.tsx # Criação da empresa no primeiro acesso
│   │   ├── dashboard/DashboardHome.tsx
│   │   ├── customizer/CanvasStudio.tsx  # Estúdio Visual (Fabric.js)
│   │   ├── leads/LeadsPipeline.tsx      # Kanban (dnd-kit) com dados reais
│   │   ├── resources/ResourcesCenter.tsx # Central de Recursos com gate por plano
│   │   └── billing/BillingSettings.tsx   # Plano, faturas, chave de webhook
│   ├── lib/
│   │   ├── supabase.ts              # Cliente Supabase (client-side)
│   │   ├── AuthProvider.tsx         # Contexto de autenticação
│   │   ├── queries.ts               # Acesso a dados (Supabase real ou mock automático)
│   │   ├── mockData.ts              # Dados de demonstração (fallback sem backend)
│   │   ├── format.ts                # Helpers de formatação
│   │   └── cn.ts
│   └── styles/index.css
└── server/
    └── functions/webhooks/leadWebhook.ts   # Recepção ManyChat → normalização → CRM
```

## Como rodar localmente

```bash
npm install
npm run dev
```

O `.env` já vem preenchido com as credenciais do projeto Supabase real (URL + chave anônima/publicável — seguras para expor no client). Sem essas variáveis, o app cai automaticamente em modo demonstração com dados mockados.

## ⚠️ Um passo manual obrigatório (não dá para automatizar via API)

O projeto usa um **Auth Hook** (`public.custom_access_token_hook`) para injetar o `tenant_id` da empresa no token de login — é isso que faz o Row Level Security funcionar. Essa função já está criada no banco, mas **precisa ser ativada manualmente** no painel do Supabase (não existe endpoint de API para isso):

1. Acesse [supabase.com/dashboard](https://supabase.com/dashboard) → projeto **`mcxztppqgrtmspjcdhyt`**.
2. Vá em **Authentication → Hooks**.
3. Em **Customize Access Token (JWT) Claims hook**, selecione a função `public.custom_access_token_hook` e ative.
4. Salve.

Sem esse passo, o login funciona, mas o usuário fica preso na tela "criar empresa" (o token nunca recebe o `tenant_id`).

### Confirmação de e-mail

Por padrão, o Supabase exige confirmar o e-mail antes do primeiro login funcionar. Para testar mais rápido durante o desenvolvimento, você pode desativar em **Authentication → Providers → Email → "Confirm email"** (reative antes de ir para produção).

## O que já está validado

- Schema completo aplicado (9 tabelas, todas com RLS ativo) — `tenants`, `tenant_users`, `leads`, `lead_events`, `orders`, `resources`, `subscriptions`, `invoices`, `webhook_keys`.
- Zero alertas de segurança no linter do Supabase (`get_advisors`).
- Fluxo de cadastro (`create_tenant_and_join`) e rotação de chave de webhook (`rotate_webhook_key`) testados via simulação de JWT diretamente no banco — criam os registros certos e o RLS isola corretamente os dados entre tenants diferentes.
- Build de produção (`tsc -b && vite build`) sem erros.

**O que eu não consegui testar sozinho:** o clique real no navegador em "Criar conta"/"Entrar" contra o Supabase, porque o ambiente onde rodei os testes só tem acesso de rede a domínios específicos (registro do npm etc.), sem alcançar `supabase.co`. A lógica do backend foi validada diretamente no banco (acima), mas vale você confirmar o fluxo completo pelo navegador assim que rodar localmente.

## Próximos passos sugeridos

1. Ativar o Auth Hook e testar o cadastro/login de verdade (ver acima).
2. Trocar o mockup retangular do `CanvasStudio` por SVGs reais de moldes (camiseta, polo, uniforme).
3. Conectar `handleExport` do Estúdio a um endpoint que persista em `orders.canvas_json` e gere o PDF de ficha técnica.
4. Configurar o Supabase Realtime no `useLeads()` para atualização automática do Kanban quando o webhook (`leadWebhook.ts`) inserir um novo lead.
5. Integrar Stripe/Asaas de verdade (hoje `subscriptions`/`invoices` são criados manualmente; falta o webhook de cobrança).
6. Deploy do `server/functions/webhooks/leadWebhook.ts` em Cloud Run/Cloud Functions e configuração do ManyChat apontando para ele.
