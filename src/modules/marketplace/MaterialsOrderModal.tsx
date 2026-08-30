import { useState } from "react";
import { X, PackagePlus, Loader2, FileDown } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { useMaterialEstimator, type MaterialEstimatorInput } from "./useMaterialEstimator";
import { cn } from "@/lib/cn";
import { downloadTechpackPdf, isBackendConfigured, triggerBlobDownload, type PrintSpecPayload } from "@/lib/apiClient";

interface TechpackContext {
  /** Posição da estampa escolhida no Estúdio 3D, ou `null` se nenhum logo foi carregado. */
  printSpot: PrintSpecPayload["spot"] | null;
  scaleMultiplier: number;
  /** Captura o canvas 3D atual em base64 (PNG), sob demanda — evita recomputar a cada render. */
  getRenderSnapshots: () => { front?: string };
}

interface MaterialsOrderModalProps {
  open: boolean;
  onClose: () => void;
  input: MaterialEstimatorInput;
  /** Opcional: quando presente, habilita o botão "Baixar Ficha Técnica (PDF)". */
  techpackContext?: TechpackContext;
}

/**
 * Modal de confirmação da lista de materiais ("MaterialsEstimationModal"),
 * acoplado ao botão "Gerar Lista de Materiais" do Estúdio de Customização
 * (CanvasStudio.tsx). Lê a grade atual, estima o consumo via
 * `useMaterialEstimator` e permite adicionar tudo ao carrinho do
 * Marketplace de Insumos com um clique.
 */
export function MaterialsOrderModal({ open, onClose, input, techpackContext }: MaterialsOrderModalProps) {
  const { requirements, unmatchedCount, addMaterialsToCart, isLoadingCatalog, isAdding } =
    useMaterialEstimator(input);
  const navigate = useNavigate();
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  if (!open) return null;

  const handleAddAll = () => {
    addMaterialsToCart()
      .then(() => {
        toast.success("Insumos adicionados ao carrinho! Revise no Marketplace antes de fechar o pedido.");
        onClose();
        navigate("/suprimentos");
      })
      .catch((err: Error) => toast.error(err.message || "Não foi possível adicionar os insumos ao carrinho."));
  };

  const handleDownloadTechpack = async () => {
    setIsGeneratingPdf(true);
    try {
      const snapshots = techpackContext?.getRenderSnapshots?.() ?? {};
      const printSpot = techpackContext?.printSpot;
      const blob = await downloadTechpackPdf({
        product_type: input.productType,
        size_breakdown: { ...input.sizeBreakdown } as Record<string, number>,
        print_spec: printSpot
          ? { spot: printSpot, scale_multiplier: techpackContext?.scaleMultiplier ?? 1 }
          : null,
        front_render_base64: snapshots.front,
      });
      triggerBlobDownload(blob, `ficha-tecnica-${input.productType}.pdf`);
      toast.success("Ficha técnica gerada!");
    } catch (err) {
      toast.error((err as Error).message || "Não foi possível gerar a ficha técnica agora.");
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-surface p-6 shadow-card-hover">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-text">
              <PackagePlus className="h-5 w-5 text-primary" />
              Lista de Materiais Sugerida
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              Estimativa para {input.totalQuantity} peça(s) — ajuste manualmente no carrinho se precisar.
            </p>
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-text">
            <X className="h-5 w-5" />
          </button>
        </div>

        {isLoadingCatalog ? (
          <div className="flex h-32 items-center justify-center text-text-muted">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Carregando catálogo...
          </div>
        ) : (
          <div className="max-h-80 overflow-y-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-background text-xs text-text-muted">
                  <th className="px-3 py-2 font-medium">Insumo</th>
                  <th className="px-3 py-2 font-medium">Qtd.</th>
                  <th className="px-3 py-2 font-medium">Produto no catálogo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {requirements.map((item) => (
                  <tr key={item.key}>
                    <td className="px-3 py-2">
                      <p className="font-medium text-text">{item.label}</p>
                      <p className="text-[11px] text-text-muted">{item.note}</p>
                    </td>
                    <td className="px-3 py-2 text-text">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="px-3 py-2">
                      {item.productName ? (
                        <span className="text-text">{item.productName}</span>
                      ) : (
                        <span className="text-accent">Não encontrado no catálogo</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {unmatchedCount > 0 && !isLoadingCatalog && (
          <p className="mt-2 text-xs text-accent">
            {unmatchedCount} insumo(s) não têm correspondência automática no catálogo e não serão adicionados.
          </p>
        )}

        {isBackendConfigured() && techpackContext && (
          <button
            onClick={handleDownloadTechpack}
            disabled={isGeneratingPdf}
            className={cn(
              "mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-text transition-colors hover:bg-background",
              isGeneratingPdf && "opacity-60"
            )}
          >
            {isGeneratingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            Baixar Ficha Técnica (PDF)
          </button>
        )}

        <button
          onClick={handleAddAll}
          disabled={isAdding || isLoadingCatalog}
          className={cn(
            "mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-success px-4 py-3 text-sm font-semibold text-success-foreground shadow-card transition-shadow hover:shadow-card-hover",
            (isAdding || isLoadingCatalog) && "opacity-60"
          )}
        >
          {isAdding && <Loader2 className="h-4 w-4 animate-spin" />}
          Adicionar tudo ao Carrinho
        </button>
      </div>
    </div>
  );
}
