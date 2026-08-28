import { useMemo, useState } from "react";
import { Lock, FileText, LayoutTemplate, Sheet as SheetIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useResources, useSubscription } from "@/lib/queries";
import { PLAN_RANK, type PlanTier, type Resource } from "@/lib/mockData";
import { cn } from "@/lib/cn";

const CATEGORIES: { value: Resource["category"] | "todos"; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "trafego", label: "Tráfego Pago" },
  { value: "producao", label: "Gestão de Produção" },
  { value: "vendas", label: "Vendas B2B" },
];

const FILE_ICON: Record<Resource["fileType"], React.ComponentType<{ className?: string }>> = {
  PDF: FileText,
  Template: LayoutTemplate,
  Planilha: SheetIcon,
};

const PLAN_LABEL: Record<PlanTier, string> = {
  basico: "Básico",
  pro: "Pro",
  enterprise: "Enterprise",
};

/**
 * Central de Recursos — grid de conteúdos com filtro por categoria e
 * bloqueio automático conforme o plano ativo do tenant (useSubscription).
 */
export function ResourcesCenter() {
  const { data: resources, isLoading: loadingResources } = useResources();
  const { data: subscription } = useSubscription();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]["value"]>("todos");

  const currentPlan: PlanTier = subscription?.plan ?? "basico";

  const filtered = useMemo(() => {
    if (!resources) return [];
    if (category === "todos") return resources;
    return resources.filter((r) => r.category === category);
  }, [resources, category]);

  if (loadingResources) {
    return (
      <div className="flex h-64 items-center justify-center text-text-muted">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Carregando recursos...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.value}
            onClick={() => setCategory(c.value)}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
              category === c.value
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-surface text-text-muted hover:bg-background"
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((resource) => {
          const locked = PLAN_RANK[resource.planRequired] > PLAN_RANK[currentPlan];
          const FileIcon = FILE_ICON[resource.fileType];

          return (
            <div
              key={resource.id}
              className={cn(
                "flex flex-col rounded-2xl border border-border bg-surface p-5 shadow-card transition-all",
                !locked && "hover:-translate-y-0.5 hover:shadow-card-hover"
              )}
            >
              <div className="flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <FileIcon className="h-[18px] w-[18px]" />
                </div>
                {locked && (
                  <span className="flex items-center gap-1 rounded-full bg-text-muted/10 px-2 py-0.5 text-[11px] font-semibold text-text-muted">
                    <Lock className="h-3 w-3" />
                    Plano {PLAN_LABEL[resource.planRequired]}
                  </span>
                )}
              </div>

              <h3 className="mt-3 text-sm font-semibold text-text">{resource.title}</h3>
              <p className="mt-1 flex-1 text-xs text-text-muted">{resource.description}</p>

              <div className="mt-4 flex items-center justify-between text-[11px] text-text-muted">
                <span>{resource.fileType}</span>
                <span>{resource.publishedAt}</span>
              </div>

              <button
                disabled={locked}
                onClick={() => toast.success(`Baixando "${resource.title}"...`)}
                className={cn(
                  "mt-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                  locked
                    ? "cursor-not-allowed bg-background text-text-muted"
                    : "bg-primary text-primary-foreground shadow-glow hover:shadow-glow-hover"
                )}
              >
                {locked ? `Fazer upgrade para ${PLAN_LABEL[resource.planRequired]}` : "Baixar recurso"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
