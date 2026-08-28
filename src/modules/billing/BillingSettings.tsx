import { CheckCircle2, Copy, RefreshCw, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useSubscription, useInvoices, useWebhookKey, useRotateWebhookKey } from "@/lib/queries";
import type { PlanTier } from "@/lib/mockData";
import { cn } from "@/lib/cn";

const PLANS: { tier: PlanTier; label: string; price: string; features: string[] }[] = [
  { tier: "basico", label: "Básico", price: "R$ 97/mês", features: ["Pipeline de Leads", "Estúdio de Customização", "Recursos básicos"] },
  { tier: "pro", label: "Pro", price: "R$ 297/mês", features: ["Tudo do Básico", "Roteiros de alto ticket", "Webhooks ilimitados"] },
  { tier: "enterprise", label: "Enterprise", price: "Sob consulta", features: ["Tudo do Pro", "Multi-usuário", "Suporte dedicado"] },
];

const STATUS_TONE: Record<string, string> = {
  pago: "bg-success/10 text-success",
  pendente: "bg-primary/10 text-primary",
  atrasado: "bg-accent/10 text-accent",
};

/** Assinatura & Configurações — plano ativo, faturas e chave de webhook do tenant. */
export function BillingSettings() {
  const { data: subscription, isLoading: loadingSub } = useSubscription();
  const { data: invoices, isLoading: loadingInvoices } = useInvoices();
  const { data: webhookKey, isLoading: loadingKey } = useWebhookKey();
  const rotateKey = useRotateWebhookKey();

  const currentPlan = subscription?.plan;

  const handleCopyKey = () => {
    if (!webhookKey) return;
    navigator.clipboard?.writeText(webhookKey);
    toast.success("Chave de webhook copiada para a área de transferência.");
  };

  const handleRegenerateKey = () => {
    rotateKey.mutate(undefined, {
      onSuccess: () =>
        toast.success("Nova chave gerada! Atualize a integração do ManyChat com a nova chave."),
      onError: (err) => toast.error(err instanceof Error ? err.message : "Não foi possível gerar a chave."),
    });
  };

  if (loadingSub || loadingInvoices || loadingKey) {
    return (
      <div className="flex h-64 items-center justify-center text-text-muted">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Carregando dados da assinatura...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h2 className="mb-3 text-sm font-semibold text-text-muted">Plano ativo</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {PLANS.map((plan) => {
            const isActive = plan.tier === currentPlan;
            return (
              <div
                key={plan.tier}
                className={cn(
                  "flex flex-col rounded-2xl border p-5",
                  isActive ? "border-primary bg-primary/5 shadow-glow" : "border-border bg-surface shadow-card"
                )}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-text">{plan.label}</h3>
                  {isActive && (
                    <span className="flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary shadow-glow">
                      <CheckCircle2 className="h-3 w-3" />
                      Ativo
                    </span>
                  )}
                </div>
                <p className="mt-1 text-lg font-semibold text-text">{plan.price}</p>
                <ul className="mt-3 flex-1 space-y-1.5 text-xs text-text-muted">
                  {plan.features.map((f) => (
                    <li key={f}>• {f}</li>
                  ))}
                </ul>
                {!isActive && (
                  <button
                    onClick={() => toast.success(`Solicitação de upgrade para ${plan.label} enviada.`)}
                    className="mt-3 rounded-xl bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow-glow transition-shadow hover:shadow-glow-hover"
                  >
                    Mudar para {plan.label}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {subscription?.renewsAt && (
          <p className="mt-2 text-xs text-text-muted">Renovação automática em {subscription.renewsAt}</p>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-surface p-5 shadow-card">
        <h2 className="mb-3 text-sm font-semibold text-text">Chave de Webhook (ManyChat / CRM)</h2>
        <div className="flex flex-wrap items-center gap-2">
          <code className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm text-text">
            {webhookKey}
          </code>
          <button
            onClick={handleCopyKey}
            className="flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm text-text hover:bg-background"
          >
            <Copy className="h-4 w-4" />
            Copiar
          </button>
          <button
            onClick={handleRegenerateKey}
            disabled={rotateKey.isPending}
            className="flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm text-accent hover:bg-accent/10 disabled:opacity-60"
          >
            <RefreshCw className={cn("h-4 w-4", rotateKey.isPending && "animate-spin")} />
            Gerar nova
          </button>
        </div>
        <p className="mt-2 text-xs text-text-muted">
          Use esta chave para assinar (HMAC) os eventos enviados ao endpoint de webhooks descrito em
          <code className="mx-1 rounded bg-background px-1">server/functions/webhooks/leadWebhook.ts</code>.
        </p>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-5 shadow-card">
        <h2 className="mb-3 text-sm font-semibold text-text">Histórico de faturas</h2>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-text-muted">
              <th className="pb-2 font-medium">Referência</th>
              <th className="pb-2 font-medium">Valor</th>
              <th className="pb-2 font-medium">Status</th>
              <th className="pb-2 font-medium">Data</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {invoices?.map((invoice) => (
              <tr key={invoice.id}>
                <td className="py-2.5 text-text">{invoice.reference}</td>
                <td className="py-2.5 text-text">{invoice.amount}</td>
                <td className="py-2.5">
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS_TONE[invoice.status])}>
                    {invoice.status}
                  </span>
                </td>
                <td className="py-2.5 text-text-muted">{invoice.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
