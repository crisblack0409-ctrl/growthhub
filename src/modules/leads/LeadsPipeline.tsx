import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { toast } from "sonner";
import { MessageCircle, Instagram, Bot, Loader2 } from "lucide-react";
import { useLeads, useUpdateLeadStage } from "@/lib/queries";
import type { Lead, LeadStage } from "@/lib/mockData";
import { cn } from "@/lib/cn";
import { useDroppable, useDraggable } from "@dnd-kit/core";

const COLUMNS: { stage: LeadStage; label: string; tone: string }[] = [
  { stage: "novo", label: "Lead Novo", tone: "bg-info/10 text-info" },
  { stage: "qualificado", label: "Qualificado", tone: "bg-accent/10 text-accent" },
  { stage: "proposta", label: "Proposta Enviada", tone: "bg-primary/10 text-primary" },
  { stage: "fechado", label: "Fechado", tone: "bg-success/10 text-success" },
];

const SOURCE_ICON: Record<Lead["source"], React.ComponentType<{ className?: string }>> = {
  whatsapp: MessageCircle,
  instagram: Instagram,
  manychat: Bot,
};

/**
 * Pipeline de Leads (Kanban) — arrastar e soltar entre estágios.
 * Fonte de dados: `useLeads()` (Supabase real ou mock, ver src/lib/queries.ts).
 * Atualização otimista via `useUpdateLeadStage()`.
 */
export function LeadsPipeline() {
  const { data: leads, isLoading } = useLeads();
  const updateStage = useUpdateLeadStage();
  const [activeLead, setActiveLead] = useState<Lead | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const leadsByStage = useMemo(() => {
    const grouped: Record<LeadStage, Lead[]> = { novo: [], qualificado: [], proposta: [], fechado: [] };
    for (const lead of leads ?? []) grouped[lead.stage].push(lead);
    return grouped;
  }, [leads]);

  const handleDragStart = (event: DragStartEvent) => {
    const lead = (leads ?? []).find((l) => l.id === event.active.id);
    setActiveLead(lead ?? null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveLead(null);
    const { active, over } = event;
    if (!over) return;

    const leadId = String(active.id);
    const newStage = String(over.id) as LeadStage;
    const lead = (leads ?? []).find((l) => l.id === leadId);
    if (!lead || lead.stage === newStage) return;

    updateStage.mutate(
      { leadId, stage: newStage },
      {
        onSuccess: () => {
          const columnLabel = COLUMNS.find((c) => c.stage === newStage)?.label;
          toast.success(`${lead.name} movido para "${columnLabel}".`);
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-text-muted">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Carregando pipeline de leads...
      </div>
    );
  }

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((column) => (
          <KanbanColumn
            key={column.stage}
            stage={column.stage}
            label={column.label}
            tone={column.tone}
            leads={leadsByStage[column.stage]}
          />
        ))}
      </div>

      <DragOverlay>{activeLead ? <LeadCard lead={activeLead} dragging /> : null}</DragOverlay>
    </DndContext>
  );
}

function KanbanColumn({
  stage,
  label,
  tone,
  leads,
}: {
  stage: LeadStage;
  label: string;
  tone: string;
  leads: Lead[];
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex min-h-[420px] flex-col gap-3 rounded-2xl border border-border bg-background/60 p-3 transition-colors",
        isOver && "border-primary bg-primary/5"
      )}
    >
      <div className="flex items-center justify-between px-1">
        <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", tone)}>{label}</span>
        <span className="text-xs font-medium text-text-muted">{leads.length}</span>
      </div>

      <div className="flex flex-1 flex-col gap-2">
        {leads.map((lead) => (
          <DraggableLeadCard key={lead.id} lead={lead} />
        ))}
        {leads.length === 0 && (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border py-8 text-xs text-text-muted">
            Arraste um lead para cá
          </div>
        )}
      </div>
    </div>
  );
}

function DraggableLeadCard({ lead }: { lead: Lead }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: lead.id });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={cn("touch-none", isDragging && "opacity-30")}
    >
      <LeadCard lead={lead} />
    </div>
  );
}

function LeadCard({ lead, dragging }: { lead: Lead; dragging?: boolean }) {
  const SourceIcon = SOURCE_ICON[lead.source];

  return (
    <div
      className={cn(
        "cursor-grab rounded-xl border border-border bg-surface p-3 shadow-card transition-shadow active:cursor-grabbing",
        dragging && "rotate-2 shadow-card-hover"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-text">{lead.name}</p>
        <SourceIcon className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
      </div>
      <p className="mt-1 line-clamp-2 text-xs text-text-muted">{lead.lastMessage}</p>
      <div className="mt-2 flex items-center justify-between text-[11px] text-text-muted">
        <span>{lead.phone}</span>
        <span>{lead.updatedAt}</span>
      </div>
    </div>
  );
}
