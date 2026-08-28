/**
 * Dados de demonstração usados enquanto o Supabase não está configurado
 * (ver `isSupabaseConfigured` em `src/lib/supabase.ts`). Cada módulo
 * (leads, recursos, billing) consulta esses dados via os hooks em
 * `src/lib/queries.ts`, que decidem entre Supabase real e mock — a UI
 * nunca importa este arquivo diretamente.
 */

export type LeadStage = "novo" | "qualificado" | "proposta" | "fechado";

export interface Lead {
  id: string;
  name: string;
  phone: string;
  source: "whatsapp" | "instagram" | "manychat";
  stage: LeadStage;
  lastMessage: string;
  updatedAt: string;
}

export const MOCK_LEADS: Lead[] = [
  { id: "l1", name: "Ana Confecções", phone: "+55 11 98888-1010", source: "instagram", stage: "novo", lastMessage: "Oi, vi o anúncio de uniformes personalizados!", updatedAt: "há 12 min" },
  { id: "l2", name: "Marcos Uniformes SP", phone: "+55 11 97777-2020", source: "whatsapp", stage: "novo", lastMessage: "Quanto fica um pedido de 50 camisetas?", updatedAt: "há 38 min" },
  { id: "l3", name: "Studio Fit Roupas", phone: "+55 21 96666-3030", source: "instagram", stage: "qualificado", lastMessage: "Fechado, pode mandar a proposta.", updatedAt: "há 2h" },
  { id: "l4", name: "Indústria Têxtil Bela Vista", phone: "+55 31 95555-4040", source: "manychat", stage: "qualificado", lastMessage: "Preciso de grade P ao GG, 200 peças.", updatedAt: "há 3h" },
  { id: "l5", name: "Confecção Nova Era", phone: "+55 11 94444-5050", source: "whatsapp", stage: "proposta", lastMessage: "Vou analisar com o sócio e te retorno.", updatedAt: "ontem" },
  { id: "l6", name: "Atelier Costura Fina", phone: "+55 41 93333-6060", source: "instagram", stage: "fechado", lastMessage: "Fechado! Obrigada pela agilidade 🎉", updatedAt: "há 2 dias" },
];

export interface Resource {
  id: string;
  title: string;
  category: "trafego" | "producao" | "vendas";
  description: string;
  planRequired: "basico" | "pro" | "enterprise";
  fileType: "PDF" | "Template" | "Planilha";
  publishedAt: string;
}

export const MOCK_RESOURCES: Resource[] = [
  { id: "r1", title: "10 Criativos de Anúncio para Confecções", category: "trafego", description: "Templates editáveis (Canva) para campanhas locais no Instagram e Facebook.", planRequired: "basico", fileType: "Template", publishedAt: "Ago/2026" },
  { id: "r2", title: "Roteiro de Fechamento para Pedidos de Alto Ticket", category: "vendas", description: "Script testado para negociações acima de R$ 5.000 com indústrias e revendas.", planRequired: "pro", fileType: "PDF", publishedAt: "Ago/2026" },
  { id: "r3", title: "Manual de Controle de Produção Semanal", category: "producao", description: "Planilha para acompanhar grade, prazo e status de cada lote de produção.", planRequired: "basico", fileType: "Planilha", publishedAt: "Jul/2026" },
  { id: "r4", title: "Playbook de Tráfego Pago para Uniformes Corporativos", category: "trafego", description: "Estrutura de campanha completa para captar contratos B2B recorrentes.", planRequired: "enterprise", fileType: "PDF", publishedAt: "Jul/2026" },
  { id: "r5", title: "Scripts de Qualificação Automática via WhatsApp", category: "vendas", description: "Mensagens prontas para o ManyChat filtrar leads antes de chegar no vendedor.", planRequired: "pro", fileType: "Template", publishedAt: "Jun/2026" },
  { id: "r6", title: "Checklist de Expedição e Controle de Qualidade", category: "producao", description: "Passo a passo para reduzir devoluções por erro de grade ou estampa.", planRequired: "basico", fileType: "PDF", publishedAt: "Jun/2026" },
];

export type PlanTier = "basico" | "pro" | "enterprise";

export const PLAN_RANK: Record<PlanTier, number> = { basico: 0, pro: 1, enterprise: 2 };

export interface Invoice {
  id: string;
  reference: string;
  amount: string;
  status: "pago" | "pendente" | "atrasado";
  date: string;
}

export const MOCK_INVOICES: Invoice[] = [
  { id: "inv1", reference: "Agosto/2026", amount: "R$ 297,00", status: "pago", date: "01/08/2026" },
  { id: "inv2", reference: "Julho/2026", amount: "R$ 297,00", status: "pago", date: "01/07/2026" },
  { id: "inv3", reference: "Junho/2026", amount: "R$ 297,00", status: "pago", date: "01/06/2026" },
];

export const MOCK_SUBSCRIPTION = {
  plan: "pro" as PlanTier,
  renewsAt: "01/09/2026",
  webhookKey: "whk_live_9f2a1c...e07b",
};
