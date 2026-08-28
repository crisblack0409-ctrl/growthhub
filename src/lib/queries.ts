import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { formatRelativeTime } from "@/lib/format";
import {
  MOCK_LEADS,
  MOCK_RESOURCES,
  MOCK_INVOICES,
  MOCK_SUBSCRIPTION,
  type Lead,
  type LeadStage,
  type Resource,
  type Invoice,
  type PlanTier,
} from "@/lib/mockData";

/**
 * Camada de acesso a dados. Cada hook tenta o Supabase real primeiro;
 * se `isSupabaseConfigured` for falso (ambiente de preview/demo sem
 * backend), cai para os dados mockados — a UI não precisa saber a
 * diferença. As linhas vindas do Postgres (snake_case, sem formatação)
 * são normalizadas para o mesmo formato que os componentes já consomem.
 */

const SIMULATED_LATENCY_MS = 250;
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------- Leads ----------------

interface LeadRow {
  id: string;
  name: string;
  phone: string | null;
  source: Lead["source"] | "unknown";
  stage: LeadStage;
  updated_at: string;
}

function mapLeadRow(row: LeadRow): Lead {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone ?? "—",
    source: row.source === "unknown" ? "manychat" : row.source,
    stage: row.stage,
    lastMessage: "Sem mensagens registradas ainda.",
    updatedAt: formatRelativeTime(row.updated_at),
  };
}

export function useLeads() {
  return useQuery({
    queryKey: ["leads"],
    queryFn: async (): Promise<Lead[]> => {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from("leads")
          .select("id, name, phone, source, stage, updated_at")
          .order("updated_at", { ascending: false });
        if (error) throw error;
        return (data as LeadRow[]).map(mapLeadRow);
      }
      await delay(SIMULATED_LATENCY_MS);
      return MOCK_LEADS;
    },
  });
}

export function useUpdateLeadStage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ leadId, stage }: { leadId: string; stage: LeadStage }) => {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase
          .from("leads")
          .update({ stage, updated_at: new Date().toISOString() })
          .eq("id", leadId);
        if (error) throw error;
        return;
      }
      await delay(150);
      // Sem backend: a atualização otimista no cache já reflete a mudança.
    },
    onMutate: async ({ leadId, stage }) => {
      await queryClient.cancelQueries({ queryKey: ["leads"] });
      const previous = queryClient.getQueryData<Lead[]>(["leads"]);
      queryClient.setQueryData<Lead[]>(["leads"], (old) =>
        (old ?? []).map((lead) => (lead.id === leadId ? { ...lead, stage } : lead))
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(["leads"], context.previous);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
    },
  });
}

// ---------------- Recursos ----------------

interface ResourceRow {
  id: string;
  title: string;
  category: Resource["category"];
  description: string | null;
  plan_required: PlanTier;
  file_type: Resource["fileType"];
  published_at: string;
}

function mapResourceRow(row: ResourceRow): Resource {
  const date = new Date(row.published_at);
  const monthLabel = date.toLocaleDateString("pt-BR", { month: "short", year: "numeric" });

  return {
    id: row.id,
    title: row.title,
    category: row.category,
    description: row.description ?? "",
    planRequired: row.plan_required,
    fileType: row.file_type,
    publishedAt: monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1),
  };
}

export function useResources() {
  return useQuery({
    queryKey: ["resources"],
    queryFn: async (): Promise<Resource[]> => {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from("resources")
          .select("id, title, category, description, plan_required, file_type, published_at")
          .order("published_at", { ascending: false });
        if (error) throw error;
        return (data as ResourceRow[]).map(mapResourceRow);
      }
      await delay(SIMULATED_LATENCY_MS);
      return MOCK_RESOURCES;
    },
  });
}

// ---------------- Assinatura / Billing ----------------

interface SubscriptionRow {
  plan_tier?: PlanTier; // preenchido via join manual abaixo
  current_period_end: string | null;
}

export function useSubscription() {
  return useQuery({
    queryKey: ["subscription"],
    queryFn: async () => {
      if (isSupabaseConfigured && supabase) {
        // `subscriptions` não guarda o plano (isso vive em `tenants.plan`);
        // buscamos os dois e combinamos no client.
        const [{ data: sub, error: subError }, { data: tenant, error: tenantError }] = await Promise.all([
          supabase.from("subscriptions").select("current_period_end").maybeSingle(),
          supabase.from("tenants").select("plan").maybeSingle(),
        ]);
        if (subError) throw subError;
        if (tenantError) throw tenantError;

        const row = sub as SubscriptionRow | null;
        return {
          plan: (tenant?.plan as PlanTier) ?? "basico",
          renewsAt: row?.current_period_end
            ? new Date(row.current_period_end).toLocaleDateString("pt-BR")
            : "—",
        };
      }
      await delay(SIMULATED_LATENCY_MS);
      return { plan: MOCK_SUBSCRIPTION.plan, renewsAt: MOCK_SUBSCRIPTION.renewsAt };
    },
  });
}

export function useWebhookKey() {
  return useQuery({
    queryKey: ["webhookKey"],
    queryFn: async (): Promise<string> => {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from("webhook_keys")
          .select("key_hash")
          .is("revoked_at", null)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) throw error;
        return data?.key_hash ?? "Nenhuma chave gerada ainda.";
      }
      await delay(SIMULATED_LATENCY_MS);
      return MOCK_SUBSCRIPTION.webhookKey;
    },
  });
}

export function useRotateWebhookKey() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (): Promise<string> => {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.rpc("rotate_webhook_key");
        if (error) throw error;
        return data as string;
      }
      await delay(200);
      return `whk_live_${Math.random().toString(36).slice(2, 10)}...${Math.random().toString(36).slice(2, 6)}`;
    },
    onSuccess: (newKey) => {
      queryClient.setQueryData(["webhookKey"], newKey);
    },
  });
}

interface InvoiceRow {
  id: string;
  reference: string;
  amount_cents: number;
  status: Invoice["status"];
  issued_at: string;
}

function mapInvoiceRow(row: InvoiceRow): Invoice {
  return {
    id: row.id,
    reference: row.reference,
    amount: (row.amount_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
    status: row.status,
    date: new Date(row.issued_at).toLocaleDateString("pt-BR"),
  };
}

export function useInvoices() {
  return useQuery({
    queryKey: ["invoices"],
    queryFn: async (): Promise<Invoice[]> => {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from("invoices")
          .select("id, reference, amount_cents, status, issued_at")
          .order("issued_at", { ascending: false });
        if (error) throw error;
        return (data as InvoiceRow[]).map(mapInvoiceRow);
      }
      await delay(SIMULATED_LATENCY_MS);
      return MOCK_INVOICES;
    },
  });
}
