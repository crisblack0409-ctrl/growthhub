import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import * as fabric from "fabric";
import { toast } from "sonner";
import { Upload, Trash2, Download, RotateCw, Palette, PackagePlus } from "lucide-react";
import { cn } from "@/lib/cn";
import { MaterialsOrderModal } from "@/modules/marketplace/MaterialsOrderModal";
import type { ProductType, SizeBreakdown } from "@/modules/marketplace/useMaterialEstimator";

/**
 * Estúdio de Customização Visual (Canvas)
 * -----------------------------------------
 * Ferramenta interativa para posicionar logos/estampas sobre um mockup
 * de peça (camiseta, uniforme), ajustar cor/tamanho/grade, e exportar:
 *   1) PNG do mockup final (preview para o cliente)
 *   2) JSON de especificação técnica (posição, escala, cor, grade) — usado
 *      para gerar a ficha de produção e alimentar `orders.canvas_json`.
 *
 * Fabric.js foi escolhido por serializar objetos vetoriais nativamente
 * (canvas.toJSON()), o que permite reabrir um pedido exatamente como
 * o cliente deixou.
 */

const SIZES = ["PP", "P", "M", "G", "GG", "XG"] as const;
const COLORS = [
  { name: "Branco", hex: "#FFFFFF" },
  { name: "Preto", hex: "#0F172A" },
  { name: "Azul Petróleo", hex: "#1E293B" },
  { name: "Índigo", hex: "#2563EB" },
  { name: "Esmeralda", hex: "#10B981" },
  { name: "Laranja", hex: "#F97316" },
];

interface GradeItem {
  size: (typeof SIZES)[number];
  quantity: number;
}

export function CanvasStudio() {
  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const fabricCanvasRef = useRef<fabric.Canvas | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [garmentColor, setGarmentColor] = useState(COLORS[0].hex);
  const [hasActiveObject, setHasActiveObject] = useState(false);
  const [grade, setGrade] = useState<GradeItem[]>(
    SIZES.map((size) => ({ size, quantity: 0 }))
  );
  const [productType, setProductType] = useState<ProductType>("tshirt_sport");
  const [materialsModalOpen, setMaterialsModalOpen] = useState(false);

  // Inicializa o canvas Fabric e o mockup base (a "peça").
  useEffect(() => {
    if (!canvasElRef.current) return;

    const canvas = new fabric.Canvas(canvasElRef.current, {
      width: 480,
      height: 560,
      backgroundColor: "#0F1219",
      preserveObjectStacking: true,
    });
    fabricCanvasRef.current = canvas;

    // Mockup base: silhueta simplificada da peça (substituir por SVG real do molde).
    const garment = new fabric.Rect({
      left: 90,
      top: 60,
      width: 300,
      height: 420,
      rx: 24,
      ry: 24,
      fill: garmentColor,
      stroke: "#232734",
      strokeWidth: 2,
      selectable: false,
      evented: false,
      name: "garment-base",
    });
    canvas.add(garment);
    canvas.renderAll();

    canvas.on("selection:created", () => setHasActiveObject(true));
    canvas.on("selection:updated", () => setHasActiveObject(true));
    canvas.on("selection:cleared", () => setHasActiveObject(false));

    return () => {
      canvas.dispose();
      fabricCanvasRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Atualiza a cor da peça sem recriar o canvas inteiro.
  useEffect(() => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    const base = canvas.getObjects().find((o) => (o as any).name === "garment-base");
    if (base) {
      base.set("fill", garmentColor);
      canvas.renderAll();
    }
  }, [garmentColor]);

  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const canvas = fabricCanvasRef.current;
    if (!file || !canvas) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      fabric.FabricImage.fromURL(dataUrl).then((img) => {
        img.scaleToWidth(140);
        img.set({
          left: 240,
          top: 260,
          originX: "center",
          originY: "center",
          cornerColor: "#FF6B00",
          cornerStyle: "circle",
          transparentCorners: false,
        });
        canvas.add(img);
        canvas.setActiveObject(img);
        canvas.renderAll();
        toast.success("Estampa adicionada! Arraste para posicionar.");
      });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }, []);

  const handleDeleteSelected = () => {
    const canvas = fabricCanvasRef.current;
    const active = canvas?.getActiveObject();
    if (canvas && active) {
      canvas.remove(active);
      canvas.discardActiveObject();
      canvas.renderAll();
    }
  };

  const handleRotateSelected = () => {
    const canvas = fabricCanvasRef.current;
    const active = canvas?.getActiveObject();
    if (canvas && active) {
      active.rotate(((active.angle || 0) + 15) % 360);
      canvas.renderAll();
    }
  };

  const updateGradeQty = (size: (typeof SIZES)[number], quantity: number) => {
    setGrade((prev) =>
      prev.map((g) => (g.size === size ? { ...g, quantity: Math.max(0, quantity) } : g))
    );
  };

  const totalQuantity = grade.reduce((s, g) => s + g.quantity, 0);

  const sizeBreakdown: SizeBreakdown = useMemo(
    () =>
      grade.reduce((acc, g) => {
        if (g.quantity > 0) acc[g.size] = g.quantity;
        return acc;
      }, {} as SizeBreakdown),
    [grade]
  );

  /** Exporta PNG (preview) + JSON de especificação técnica de produção. */
  const handleExport = () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;

    const pngDataUrl = canvas.toDataURL({ format: "png", quality: 1, multiplier: 2 });

    const spec = {
      garmentColor,
      grade: grade.filter((g) => g.quantity > 0),
      totalQuantity: grade.reduce((sum, g) => sum + g.quantity, 0),
      canvasJson: canvas.toJSON(),
      exportedAt: new Date().toISOString(),
    };

    // Em produção: enviar `spec` + `pngDataUrl` para o endpoint de pedidos
    // (ex: POST /api/orders) em vez de baixar localmente.
    const link = document.createElement("a");
    link.href = pngDataUrl;
    link.download = "mockup-preview.png";
    link.click();

    console.log("Especificação técnica do pedido:", spec);
    toast.success("Ficha técnica gerada! Mockup exportado.");
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
      {/* Área do canvas */}
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-surface p-6 shadow-card">
        <canvas ref={canvasElRef} className="rounded-xl" />

        <div className="flex flex-wrap items-center justify-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/svg+xml"
            className="hidden"
            onChange={handleFileChange}
          />
          <ToolButton icon={Upload} label="Carregar estampa" onClick={handleUploadClick} />
          <ToolButton
            icon={RotateCw}
            label="Girar 15°"
            onClick={handleRotateSelected}
            disabled={!hasActiveObject}
          />
          <ToolButton
            icon={Trash2}
            label="Remover"
            onClick={handleDeleteSelected}
            disabled={!hasActiveObject}
            tone="danger"
          />
        </div>
      </div>

      {/* Painel lateral: cor, grade, exportação */}
      <div className="flex flex-col gap-5">
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-card">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-text">
            <Palette className="h-4 w-4 text-primary" />
            Cor da peça
          </h3>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button
                key={c.hex}
                title={c.name}
                onClick={() => setGarmentColor(c.hex)}
                className={cn(
                  "h-8 w-8 rounded-full border-2 transition-transform hover:scale-110",
                  garmentColor === c.hex ? "border-primary" : "border-border"
                )}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5 shadow-card">
          <h3 className="mb-3 text-sm font-semibold text-text">Tipo de peça</h3>
          <select
            value={productType}
            onChange={(e) => setProductType(e.target.value as ProductType)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="tshirt_sport">Camiseta Esportiva</option>
            <option value="polo">Polo</option>
            <option value="oversized">Oversized</option>
          </select>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5 shadow-card">
          <h3 className="mb-3 text-sm font-semibold text-text">Grade de tamanhos</h3>
          <div className="space-y-2">
            {grade.map((g) => (
              <div key={g.size} className="flex items-center justify-between gap-3">
                <span className="w-10 text-sm font-medium text-text-muted">{g.size}</span>
                <input
                  type="number"
                  min={0}
                  value={g.quantity}
                  onChange={(e) => updateGradeQty(g.size, Number(e.target.value))}
                  className="w-20 rounded-lg border border-border bg-background px-2 py-1 text-sm text-text focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-text-muted">
            Total: <strong className="text-text">{totalQuantity}</strong> peças
          </p>
        </section>

        <button
          onClick={handleExport}
          className="flex items-center justify-center gap-2 rounded-xl bg-success px-4 py-3 text-sm font-semibold text-success-foreground shadow-card transition-shadow hover:shadow-card-hover"
        >
          <Download className="h-4 w-4" />
          Exportar mockup + ficha técnica
        </button>

        <button
          onClick={() => setMaterialsModalOpen(true)}
          disabled={totalQuantity === 0}
          className="flex items-center justify-center gap-2 rounded-xl border border-primary bg-primary/5 px-4 py-3 text-sm font-semibold text-primary transition-all hover:bg-primary/10 hover:shadow-glow disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:shadow-none"
        >
          <PackagePlus className="h-4 w-4" />
          Gerar Lista de Materiais
        </button>
      </div>

      <MaterialsOrderModal
        open={materialsModalOpen}
        onClose={() => setMaterialsModalOpen(false)}
        input={{ productType, totalQuantity, sizeBreakdown }}
      />
    </div>
  );
}

function ToolButton({
  icon: Icon,
  label,
  onClick,
  disabled,
  tone = "default",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: "default" | "danger";
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-medium transition-colors",
        disabled
          ? "cursor-not-allowed opacity-40"
          : tone === "danger"
          ? "text-accent hover:bg-accent/10"
          : "text-text hover:bg-background"
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}
