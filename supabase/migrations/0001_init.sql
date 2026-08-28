-- ============================================================================
-- GrowthHub — Migration inicial
-- Schema multi-tenant com Row Level Security (RLS) por tenant_id.
-- Convenção: toda tabela de dados de negócio carrega tenant_id e uma policy
-- que compara com o claim `tenant_id` do JWT emitido pelo Supabase Auth.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Tenants & Usuários
-- ---------------------------------------------------------------------------

create table if not exists tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan text not null default 'basico' check (plan in ('basico', 'pro', 'enterprise')),
  created_at timestamptz not null default now()
);

create table if not exists tenant_users (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Leads & Eventos de Webhook
-- ---------------------------------------------------------------------------

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  name text not null,
  phone text,
  source text not null default 'unknown' check (source in ('whatsapp', 'instagram', 'manychat', 'unknown')),
  stage text not null default 'novo' check (stage in ('novo', 'qualificado', 'proposta', 'fechado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_leads_tenant on leads (tenant_id);
create index if not exists idx_leads_tenant_phone on leads (tenant_id, phone);

create table if not exists lead_events (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references leads(id) on delete cascade,
  tenant_id uuid not null references tenants(id) on delete cascade,
  payload_jsonb jsonb not null,
  received_at timestamptz not null default now()
);

create index if not exists idx_lead_events_tenant on lead_events (tenant_id);
create index if not exists idx_lead_events_lead on lead_events (lead_id);

-- ---------------------------------------------------------------------------
-- Pedidos (Estúdio de Customização)
-- ---------------------------------------------------------------------------

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  lead_id uuid references leads(id) on delete set null,
  canvas_json jsonb,
  spec_pdf_url text,
  status text not null default 'rascunho' check (status in ('rascunho', 'producao', 'pronto', 'enviado')),
  created_at timestamptz not null default now()
);

create index if not exists idx_orders_tenant on orders (tenant_id);

-- ---------------------------------------------------------------------------
-- Recursos (Central de Recursos) — conteúdo global, não por tenant
-- ---------------------------------------------------------------------------

create table if not exists resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('trafego', 'producao', 'vendas')),
  description text,
  plan_required text not null default 'basico' check (plan_required in ('basico', 'pro', 'enterprise')),
  file_url text,
  file_type text not null default 'PDF' check (file_type in ('PDF', 'Template', 'Planilha')),
  published_at date not null default current_date
);

-- ---------------------------------------------------------------------------
-- Assinaturas & Faturas
-- ---------------------------------------------------------------------------

create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null unique references tenants(id) on delete cascade,
  provider text not null default 'stripe' check (provider in ('stripe', 'asaas')),
  provider_customer_id text,
  status text not null default 'active' check (status in ('active', 'past_due', 'canceled')),
  current_period_end timestamptz
);

create table if not exists invoices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  reference text not null,
  amount_cents integer not null,
  status text not null default 'pendente' check (status in ('pago', 'pendente', 'atrasado')),
  issued_at date not null default current_date
);

create index if not exists idx_invoices_tenant on invoices (tenant_id);

-- ---------------------------------------------------------------------------
-- Chaves de Webhook (usadas por server/functions/webhooks/leadWebhook.ts)
-- ---------------------------------------------------------------------------

create table if not exists webhook_keys (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  key_hash text not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index if not exists idx_webhook_keys_tenant on webhook_keys (tenant_id) where revoked_at is null;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- Assume-se um claim customizado `tenant_id` no JWT (configurado via
-- Supabase Auth Hook ou `raw_app_meta_data` no momento do convite do usuário).
-- ---------------------------------------------------------------------------

alter table tenants enable row level security;
alter table tenant_users enable row level security;
alter table leads enable row level security;
alter table lead_events enable row level security;
alter table orders enable row level security;
alter table resources enable row level security;
alter table subscriptions enable row level security;
alter table invoices enable row level security;
alter table webhook_keys enable row level security;

create or replace function auth_tenant_id() returns uuid as $$
  select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'tenant_id', '')::uuid;
$$ language sql stable;

-- tenants: usuário só vê o próprio tenant
create policy tenant_isolation_select on tenants
  for select using (id = auth_tenant_id());

-- tenant_users: só membros do próprio tenant
create policy tenant_users_isolation on tenant_users
  for all using (tenant_id = auth_tenant_id());

-- leads
create policy leads_isolation on leads
  for all using (tenant_id = auth_tenant_id());

-- lead_events
create policy lead_events_isolation on lead_events
  for all using (tenant_id = auth_tenant_id());

-- orders
create policy orders_isolation on orders
  for all using (tenant_id = auth_tenant_id());

-- resources: leitura liberada a qualquer tenant autenticado (o gate por
-- plano é feito na aplicação); sem policy de escrita para usuários finais.
create policy resources_read_all on resources
  for select using (auth.role() = 'authenticated');

-- subscriptions
create policy subscriptions_isolation on subscriptions
  for all using (tenant_id = auth_tenant_id());

-- invoices
create policy invoices_isolation on invoices
  for all using (tenant_id = auth_tenant_id());

-- webhook_keys
create policy webhook_keys_isolation on webhook_keys
  for all using (tenant_id = auth_tenant_id());

-- ---------------------------------------------------------------------------
-- Seed mínimo de exemplo (opcional — remover em produção)
-- ---------------------------------------------------------------------------

insert into resources (title, category, description, plan_required, file_type, published_at) values
  ('10 Criativos de Anúncio para Confecções', 'trafego', 'Templates editáveis (Canva) para campanhas locais no Instagram e Facebook.', 'basico', 'Template', '2026-08-01'),
  ('Roteiro de Fechamento para Pedidos de Alto Ticket', 'vendas', 'Script testado para negociações acima de R$ 5.000 com indústrias e revendas.', 'pro', 'PDF', '2026-08-01'),
  ('Manual de Controle de Produção Semanal', 'producao', 'Planilha para acompanhar grade, prazo e status de cada lote de produção.', 'basico', 'Planilha', '2026-07-01')
on conflict do nothing;
