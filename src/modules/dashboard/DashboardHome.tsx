import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { DollarSign, MessageCircleMore, PackageCheck, Wand2, Flame, FileDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useLeads } from "@/lib/queries";

interface SummaryCard {
  label: string;
  value: string;
  delta: string;
  positive: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

const SHORTCUTS = [
  { label: "Abrir Estúdio de Criação", icon: Wand2, to: "/estudio", tone: "primary" as const },
  { label: "Ver Leads Quentes", icon: Flame, to: "/leads", tone: "accent" as const },
  { label: "Baixar Templates do Mês", icon: FileDown, to: "/recursos", tone: "success" as const },
];

export function DashboardHome() {
  const navigate = useNavigate();
  const { data: leads } = useLeads();

  // Faturamento e pedidos em produção dependem dos módulos de Pedidos/
  // Pagamentos (ainda não implementados) — mantidos como placeholder até lá.
  // Leads capturados já reflete os dados reais do Supabase.
  const summary: SummaryCard[] = useMemo(
    () => [
      { label: "Faturamento do mês", value: "R$ 48.320", delta: "+12% vs. mês anterior", positive: true, icon: DollarSign },
      {
        label: "Leads capturados",
        value: String(leads?.length ?? 0),
        delta: `${leads?.filter((l) => l.stage === "novo").length ?? 0} aguardando qualificação`,
        positive: true,
        icon: MessageCircleMore,
      },
      { label: "Pedidos em produção", value: "27", delta: "4 prontos para envio", positive: true, icon: PackageCheck },
    ],
    [leads]
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {summary.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-border bg-surface p-5 shadow-card"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm text-text-muted">{card.label}</span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <card.icon className="h-[18px] w-[18px]" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-semibold text-text">{card.value}</p>
            <p
              className={cn(
                "mt-1 text-xs font-medium",
                card.positive ? "text-success" : "text-accent"
              )}
            >
              {card.delta}
            </p>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-text-muted">Atalhos rápidos</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {SHORTCUTS.map((shortcut) => (
            <button
              key={shortcut.label}
              onClick={() => {
                navigate(shortcut.to);
                toast.success("Tudo pronto! Redirecionando você agora.");
              }}
              className="group flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-left shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
            >
              <div
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-xl",
                  shortcut.tone === "primary" && "bg-primary/10 text-primary",
                  shortcut.tone === "accent" && "bg-accent/10 text-accent",
                  shortcut.tone === "success" && "bg-success/10 text-success"
                )}
              >
                <shortcut.icon className="h-5 w-5" />
              </div>
              <span className="text-sm font-medium text-text">{shortcut.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-5 shadow-card">
        <h2 className="mb-3 text-sm font-semibold text-text-muted">Atividade recente</h2>
        <ul className="divide-y divide-border text-sm">
          <li className="flex items-center justify-between py-2.5">
            <span className="text-text">Novo lead via Instagram: <strong>Ana Confecções</strong></span>
            <span className="text-text-muted">há 12 min</span>
          </li>
          <li className="flex items-center justify-between py-2.5">
            <span className="text-text">Pedido #1042 movido para <strong>Produção</strong></span>
            <span className="text-text-muted">há 40 min</span>
          </li>
          <li className="flex items-center justify-between py-2.5">
            <span className="text-text">Webhook ManyChat processado com sucesso</span>
            <span className="text-text-muted">há 1h</span>
          </li>
        </ul>
      </section>
    </div>
  );
}
