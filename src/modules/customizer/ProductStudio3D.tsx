import { Suspense, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, ContactShadows, Html } from "@react-three/drei";
import { motion } from "framer-motion";
import { Upload, Loader2, PackagePlus, RotateCw, Palette, Shirt } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { MaterialsOrderModal } from "@/modules/marketplace/MaterialsOrderModal";
import { PRODUCT_TYPE_LABEL, type ProductType, type SizeBreakdown } from "@/modules/marketplace/useMaterialEstimator";
import { Garment3D, type DecalTransform, type PrintSpot } from "./Garment3D";
import { isBackendConfigured, processLogoOnServer } from "@/lib/apiClient";

/**
 * Estúdio Visual 3D de Peças & Mockups (referência: 3dmockups.app)
 * ------------------------------------------------------------------
 * Substitui o antigo customizador plano (CanvasStudio, quadrado 2D
 * estático) por um visualizador 3D interativo em tempo real: rotação
 * 360°, troca de modelo de peça, cor do tecido e posicionamento de
 * logo/estampa via Decal sobre a malha 3D.
 *
 * As peças são geometria primitiva construída em código (Garment3D) —
 * um placeholder realista e leve, trocável por modelos .glb
 * profissionais no futuro sem mudar a API dos componentes abaixo.
 */

const MODELS: { id: ProductType; label: string }[] = [
  { id: "tshirt_dryfit", label: PRODUCT_TYPE_LABEL.tshirt_dryfit },
  { id: "oversized_streetwear", label: PRODUCT_TYPE_LABEL.oversized_streetwear },
  { id: "polo", label: PRODUCT_TYPE_LABEL.polo },
  { id: "hoodie", label: PRODUCT_TYPE_LABEL.hoodie },
  { id: "jaqueta_corta_vento", label: PRODUCT_TYPE_LABEL.jaqueta_corta_vento },
  { id: "regata", label: PRODUCT_TYPE_LABEL.regata },
  { id: "jogger", label: PRODUCT_TYPE_LABEL.jogger },
  { id: "bone", label: PRODUCT_TYPE_LABEL.bone },
];

const COLORS = [
  { name: "Branco", hex: "#F8FAFC" },
  { name: "Preto", hex: "#0F172A" },
  { name: "Azul Petróleo", hex: "#1E293B" },
  { name: "Índigo", hex: "#2563EB" },
  { name: "Esmeralda", hex: "#10B981" },
  { name: "Laranja", hex: "#FF6B00" },
  { name: "Cinza Mescla", hex: "#94A3B8" },
  { name: "Vinho", hex: "#7F1D1D" },
];

const PRINT_SPOTS: { id: PrintSpot; label: string }[] = [
  { id: "peito-esquerdo", label: "Peito esquerdo" },
  { id: "frente-central", label: "Frente central" },
  { id: "costas", label: "Costas" },
  { id: "manga", label: "Manga" },
];

const SIZES = ["PP", "P", "M", "G", "GG", "XGG"] as const;

interface GradeItem {
  size: (typeof SIZES)[number];
  quantity: number;
}

function LoadingFallback() {
  return (
    <Html center>
      <div className="flex flex-col items-center gap-2 text-primary">
        <Loader2 className="h-8 w-8 animate-spin" />
        <span className="text-xs font-medium text-text-muted">Carregando peça 3D...</span>
      </div>
    </Html>
  );
}

export function ProductStudio3D() {
  const [productType, setProductType] = useState<ProductType>("tshirt_dryfit");
  const [color, setColor] = useState(COLORS[0].hex);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [printSpot, setPrintSpot] = useState<PrintSpot>("frente-central");
  const [scaleMultiplier, setScaleMultiplier] = useState(1);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [opacity, setOpacity] = useState(1);
  const [grade, setGrade] = useState<GradeItem[]>(SIZES.map((size) => ({ size, quantity: 0 })));
  const [materialsModalOpen, setMaterialsModalOpen] = useState(false);
  const [isProcessingLogo, setIsProcessingLogo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);

  const decalTransform: DecalTransform = useMemo(
    () => ({ scaleMultiplier, rotationDeg, opacity }),
    [scaleMultiplier, rotationDeg, opacity]
  );

  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/image\/(png|svg\+xml|jpeg)/.test(file.type)) {
      toast.error("Envie um arquivo PNG, JPG ou SVG.");
      return;
    }

    // Sem backend configurado (VITE_API_BASE_URL ausente): mantém o
    // comportamento 100% client-side original — nunca bloqueia o usuário.
    if (!isBackendConfigured() || file.type === "image/svg+xml") {
      const url = URL.createObjectURL(file);
      setLogoUrl(url);
      toast.success("Estampa carregada! Ajuste a posição abaixo.");
      return;
    }

    setIsProcessingLogo(true);
    try {
      const processedBlob = await processLogoOnServer(file, true);
      const url = URL.createObjectURL(processedBlob);
      setLogoUrl(url);
      toast.success("Fundo removido automaticamente! Ajuste a posição abaixo.");
    } catch (err) {
      // Se o backend falhar (fora do ar, timeout etc.), cai pro upload local
      // simples em vez de travar o fluxo do usuário.
      const url = URL.createObjectURL(file);
      setLogoUrl(url);
      toast.warning(
        (err as Error).message?.includes("Backend não configurado")
          ? "Estampa carregada."
          : "Não deu pra remover o fundo automaticamente, mas a estampa foi carregada."
      );
    } finally {
      setIsProcessingLogo(false);
    }
  };

  const getRenderSnapshots = (): { front?: string } => {
    if (!canvasElRef.current) return {};
    try {
      return { front: canvasElRef.current.toDataURL("image/png").split(",")[1] };
    } catch {
      // toDataURL pode falhar (ex.: contexto perdido) — ficha técnica
      // continua funcionando normalmente, só sem o render anexado.
      return {};
    }
  };

  const updateGradeQty = (size: (typeof SIZES)[number], quantity: number) => {
    setGrade((prev) => prev.map((g) => (g.size === size ? { ...g, quantity: Math.max(0, quantity) } : g)));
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]"
    >
      {/* Canvas 3D */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-card">
        {/* Seletor de modelos */}
        <div className="flex flex-wrap gap-2">
          {MODELS.map((m) => (
            <button
              key={m.id}
              onClick={() => setProductType(m.id)}
              className={cn(
                "flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors",
                productType === m.id
                  ? "border-primary bg-primary/10 text-primary shadow-glow"
                  : "border-border text-text-muted hover:bg-background hover:text-text"
              )}
            >
              <Shirt className="h-3.5 w-3.5" />
              {m.label}
            </button>
          ))}
        </div>

        <div className="relative h-[440px] overflow-hidden rounded-xl border border-border bg-[#0F1219]">
          <Canvas
            shadows
            camera={{ position: [0, -0.1, 4.4], fov: 38 }}
            gl={{ preserveDrawingBuffer: true }}
            onCreated={(state) => {
              canvasElRef.current = state.gl.domElement;
            }}
          >
            {/* Setup de luzes próprio (sem depender de HDR externo via CDN,
                que pode falhar por rede e derrubar o Canvas inteiro). */}
            <ambientLight intensity={0.6} />
            <directionalLight position={[3, 4, 5]} intensity={1.2} castShadow />
            <directionalLight position={[-3, 2, -4]} intensity={0.4} color="#FF6B00" />
            <pointLight position={[0, -2, 3]} intensity={0.25} color="#22D3EE" />
            <Suspense fallback={<LoadingFallback />}>
              <Garment3D
                productType={productType}
                color={color}
                logoUrl={logoUrl}
                printSpot={printSpot}
                decalTransform={decalTransform}
              />
            </Suspense>
            <ContactShadows position={[0, -1.5, 0]} opacity={0.5} scale={6} blur={2.4} far={2} />
            <OrbitControls
              enablePan={false}
              minDistance={2}
              maxDistance={6}
              autoRotate={false}
              makeDefault
            />
          </Canvas>
          <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/40 px-3 py-1 text-[11px] text-text-muted backdrop-blur">
            Arraste para girar 360° · Scroll para zoom
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/svg+xml"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            onClick={handleUploadClick}
            disabled={isProcessingLogo}
            className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-medium text-text transition-colors hover:bg-background disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isProcessingLogo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {isProcessingLogo
              ? "Removendo fundo automaticamente..."
              : logoUrl
                ? "Trocar logo/estampa"
                : "Enviar logo/estampa (PNG/SVG)"}
          </button>
          {isBackendConfigured() && (
            <span className="text-[11px] text-text-muted">Remoção de fundo automática ativada</span>
          )}
        </div>
      </div>

      {/* Painel lateral */}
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
                onClick={() => setColor(c.hex)}
                className={cn(
                  "h-8 w-8 rounded-full border-2 transition-transform hover:scale-110",
                  color === c.hex ? "border-primary" : "border-border"
                )}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5 shadow-card">
          <h3 className="mb-3 text-sm font-semibold text-text">Posição da estampa</h3>
          <div className="grid grid-cols-2 gap-2">
            {PRINT_SPOTS.map((spot) => (
              <button
                key={spot.id}
                onClick={() => setPrintSpot(spot.id)}
                disabled={!logoUrl}
                className={cn(
                  "rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors",
                  !logoUrl && "cursor-not-allowed opacity-40",
                  printSpot === spot.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-text-muted hover:bg-background"
                )}
              >
                {spot.label}
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-col gap-3">
            <Slider
              label="Escala"
              value={scaleMultiplier}
              min={0.5}
              max={2}
              step={0.05}
              onChange={setScaleMultiplier}
              disabled={!logoUrl}
              format={(v) => `${Math.round(v * 100)}%`}
            />
            <Slider
              label="Rotação"
              value={rotationDeg}
              min={-180}
              max={180}
              step={5}
              onChange={setRotationDeg}
              disabled={!logoUrl}
              format={(v) => `${v}°`}
              icon={<RotateCw className="h-3.5 w-3.5" />}
            />
            <Slider
              label="Opacidade"
              value={opacity}
              min={0.1}
              max={1}
              step={0.05}
              onChange={setOpacity}
              disabled={!logoUrl}
              format={(v) => `${Math.round(v * 100)}%`}
            />
          </div>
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
          onClick={() => setMaterialsModalOpen(true)}
          disabled={totalQuantity === 0}
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-shadow hover:shadow-glow-hover disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:shadow-none disabled:animate-none",
            totalQuantity > 0 && "animate-glow-pulse"
          )}
        >
          <PackagePlus className="h-4 w-4" />
          ⚡ Gerar Ficha Técnica & Comprar Insumos Deste Lote
        </button>
      </div>

      <MaterialsOrderModal
        open={materialsModalOpen}
        onClose={() => setMaterialsModalOpen(false)}
        input={{ productType, totalQuantity, sizeBreakdown }}
        techpackContext={{
          printSpot: logoUrl ? printSpot : null,
          scaleMultiplier,
          getRenderSnapshots,
        }}
      />
    </motion.div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  disabled,
  format,
  icon,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  format: (v: number) => string;
  icon?: React.ReactNode;
}) {
  return (
    <div className={cn(disabled && "opacity-40")}>
      <div className="mb-1 flex items-center justify-between text-xs text-text-muted">
        <span className="flex items-center gap-1.5">
          {icon}
          {label}
        </span>
        <span className="font-medium text-text">{format(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary"
      />
    </div>
  );
}
