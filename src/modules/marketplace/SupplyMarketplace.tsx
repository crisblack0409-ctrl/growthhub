import { useMemo, useState } from "react";
import {
  ShoppingCart,
  Package,
  Loader2,
  Minus,
  Plus,
  Trash2,
  Truck,
  Banknote,
  CreditCard,
  FileText,
  X,
  BadgePercent,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import {
  useSupplyTier,
  useProducts,
  useCart,
  useUpdateCartQuantity,
  useCheckout,
  type CheckoutInput,
} from "@/lib/marketplaceQueries";
import { useProductPricing, formatBRL, applyPixDiscount, PIX_EXTRA_DISCOUNT } from "@/lib/useProductPricing";
import type { Product } from "@/lib/marketplaceData";

const CATEGORY_LABEL: Record<Product["category"], string> = {
  blanks: "Blanks (peças em branco)",
  tecidos: "Tecidos",
  tintas_filmes: "Tintas & Filmes",
  aviamentos: "Aviamentos",
  reposicao_maquinas: "Reposição de Máquinas",
  manutencao: "Manutenção de Máquinas",
};

const CATEGORIES = Object.keys(CATEGORY_LABEL) as Product["category"][];

/** Estimativa simplificada de frete por região do CEP (2 primeiros dígitos). */
function estimateShippingCents(cep: string): number {
  const digits = cep.replace(/\D/g, "");
  if (digits.length < 2) return 0;
  const prefix = Number(digits.slice(0, 2));
  if (prefix <= 19) return 1890; // SP capital/região
  if (prefix <= 39) return 2490; // Sudeste
  if (prefix <= 59) return 3290; // Nordeste
  return 3990; // demais regiões
}

/**
 * Marketplace de Insumos B2B.
 * Catálogo com desconto dinâmico por plano de assinatura (tier), carrinho
 * e checkout com Pix (desconto extra), cartão parcelado e boleto faturado
 * (exclusivo do tier "scale"). Rota: /suprimentos
 */
export function SupplyMarketplace() {
  const { data: tier = "free", isLoading: loadingTier } = useSupplyTier();
  const { data: products, isLoading: loadingProducts } = useProducts();
  const { data: cart, isLoading: loadingCart } = useCart();
  const updateQty = useUpdateCartQuantity();
  const checkout = useCheckout();

  const pricing = useProductPricing(tier);
  const [activeCategory, setActiveCategory] = useState<Product["category"] | "all">("all");
  const [cartOpen, setCartOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<CheckoutInput["paymentMethod"]>("pix");
  const [cep, setCep] = useState("");

  const filteredProducts = useMemo(() => {
    if (!products) return [];
    if (activeCategory === "all") return products;
    return products.filter((p) => p.category === activeCategory);
  }, [products, activeCategory]);

  const cartMap = useMemo(() => {
    const map = new Map<string, number>();
    cart?.forEach((c) => map.set(c.productId, c.quantity));
    return map;
  }, [cart]);

  const cartLines = useMemo(() => {
    if (!products || !cart) return [];
    return cart
      .map((entry) => {
        const product = products.find((p) => p.id === entry.productId);
        if (!product) return null;
        const priced = pricing.priceFor(product.basePriceCents);
        return { product, quantity: entry.quantity, priced };
      })
      .filter((l): l is { product: Product; quantity: number; priced: ReturnType<typeof pricing.priceFor> } => l !== null);
  }, [products, cart, pricing]);

  const cartCount = cartLines.reduce((s, l) => s + l.quantity, 0);
  const subtotalCents = cartLines.reduce((s, l) => s + l.priced.finalPriceCents * l.quantity, 0);
  const shippingCents = estimateShippingCents(cep);
  const pixTotalCents = applyPixDiscount(subtotalCents) + shippingCents;
  const cardTotalCents = subtotalCents + shippingCents;

  const totalCents = paymentMethod === "pix" ? pixTotalCents : cardTotalCents;

  /** Primeira adição respeita o pedido mínimo do produto; as seguintes somam de 1 em 1. */
  const handleAddOne = (product: Product) => {
    const currentQty = cartMap.get(product.id) ?? 0;
    const nextQty = currentQty === 0 ? Math.max(1, product.minOrderQty) : currentQty + 1;

    updateQty.mutate(
      { productId: product.id, quantity: nextQty },
      {
        onSuccess: () =>
          toast.success(
            currentQty === 0 && product.minOrderQty > 1
              ? `${product.name} adicionado (pedido mínimo: ${product.minOrderQty} ${product.unitOfMeasure}).`
              : `${product.name} adicionado ao carrinho.`
          ),
      }
    );
  };

  const handleSetQty = (productId: string, quantity: number) => {
    updateQty.mutate({ productId, quantity });
  };

  const handleCheckout = () => {
    if (cartLines.length === 0) return;
    if (!cep || cep.replace(/\D/g, "").length < 8) {
      toast.error("Informe um CEP válido para calcular o frete.");
      return;
    }

    const input: CheckoutInput = {
      paymentMethod,
      shippingCep: cep,
      shippingCents,
      lines: cartLines.map((l) => ({
        product: l.product,
        quantity: l.quantity,
        unitPriceCents: paymentMethod === "pix" ? applyPixDiscount(l.priced.finalPriceCents) : l.priced.finalPriceCents,
        discountPct: l.priced.discountPct,
      })),
    };

    checkout.mutate(input, {
      onSuccess: () => {
        toast.success("Pedido de insumos enviado com sucesso!");
        setCartOpen(false);
        setCep("");
      },
      onError: () => toast.error("Não foi possível concluir o pedido. Tente novamente."),
    });
  };

  const isLoading = loadingTier || loadingProducts;

  return (
    <div className="relative">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text">Marketplace de Insumos</h1>
          <p className="mt-1 text-sm text-text-muted">
            Blanks, tecidos, tintas e aviamentos para sua produção — com preço especial por assinatura.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {!loadingTier && (
            <span className="flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1.5 text-xs font-semibold text-success">
              <BadgePercent className="h-3.5 w-3.5" />
              Você tem {Math.round(pricing.discountPct * 100)}% OFF neste catálogo pelo Plano {pricing.label}
            </span>
          )}
          <button
            onClick={() => setCartOpen(true)}
            className="relative flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-glow transition-shadow hover:shadow-glow-hover"
          >
            <ShoppingCart className="h-4 w-4" />
            Carrinho
            {cartCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Filtro de categorias */}
      <div className="mb-5 flex flex-wrap gap-2">
        <button
          onClick={() => setActiveCategory("all")}
          className={cn(
            "rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
            activeCategory === "all" ? "bg-primary text-primary-foreground" : "bg-surface text-text-muted hover:bg-background"
          )}
        >
          Todos
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
              activeCategory === cat ? "bg-primary text-primary-foreground" : "bg-surface text-text-muted hover:bg-background"
            )}
          >
            {CATEGORY_LABEL[cat]}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex h-48 items-center justify-center text-text-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Carregando catálogo...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredProducts.map((product) => {
            const priced = pricing.priceFor(product.basePriceCents);
            const qtyInCart = cartMap.get(product.id) ?? 0;
            return (
              <div
                key={product.id}
                className="flex flex-col rounded-2xl border border-border bg-surface p-4 shadow-card transition-shadow hover:shadow-card-hover"
              >
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Package className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-semibold text-text">{product.name}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-text-muted">{product.description}</p>

                <div className="mt-3 flex items-baseline gap-2">
                  {priced.discountPct > 0 && (
                    <span className="text-xs text-text-muted line-through">
                      {formatBRL(priced.originalPriceCents)}
                    </span>
                  )}
                  <span className="text-base font-bold text-text">{formatBRL(priced.finalPriceCents)}</span>
                  <span className="text-[11px] text-text-muted">/{product.unitOfMeasure}</span>
                </div>
                <p className="text-[11px] text-text-muted">{product.stockQty} {product.unitOfMeasure} em estoque</p>
                {product.minOrderQty > 1 && (
                  <p className="text-[11px] text-text-muted">Pedido mínimo: {product.minOrderQty} {product.unitOfMeasure}</p>
                )}

                <button
                  onClick={() => handleAddOne(product)}
                  disabled={updateQty.isPending}
                  className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-background px-3 py-2 text-xs font-semibold text-text transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {qtyInCart > 0 ? `Adicionar mais (${qtyInCart} no carrinho)` : "Adicionar ao Pedido"}
                </button>
              </div>
            );
          })}

          {filteredProducts.length === 0 && (
            <p className="col-span-full py-12 text-center text-sm text-text-muted">
              Nenhum produto nesta categoria ainda.
            </p>
          )}
        </div>
      )}

      {/* Painel do carrinho / checkout */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="flex h-full w-full max-w-md flex-col bg-surface p-6 shadow-card-hover">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-semibold text-text">
                <ShoppingCart className="h-5 w-5 text-primary" />
                Seu pedido de insumos
              </h2>
              <button onClick={() => setCartOpen(false)} className="text-text-muted hover:text-text">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto">
              {loadingCart ? (
                <div className="flex h-32 items-center justify-center text-text-muted">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              ) : cartLines.length === 0 ? (
                <p className="py-12 text-center text-sm text-text-muted">Seu carrinho está vazio.</p>
              ) : (
                cartLines.map((l) => (
                  <div key={l.product.id} className="flex items-center gap-3 rounded-xl border border-border p-3">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-text">{l.product.name}</p>
                      <p className="text-xs text-text-muted">
                        {formatBRL(l.priced.finalPriceCents)} × {l.quantity} = {formatBRL(l.priced.finalPriceCents * l.quantity)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleSetQty(l.product.id, l.quantity - 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-border text-text-muted hover:bg-background"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm text-text">{l.quantity}</span>
                      <button
                        onClick={() => handleSetQty(l.product.id, l.quantity + 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-border text-text-muted hover:bg-background"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleSetQty(l.product.id, 0)}
                        className="ml-1 flex h-7 w-7 items-center justify-center rounded-lg text-accent hover:bg-accent/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cartLines.length > 0 && (
              <div className="mt-4 space-y-4 border-t border-border pt-4">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-text-muted">
                    <Truck className="h-3.5 w-3.5" />
                    CEP para entrega
                  </label>
                  <input
                    value={cep}
                    onChange={(e) => setCep(e.target.value)}
                    placeholder="00000-000"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-medium text-text-muted">Forma de pagamento</p>
                  <div className="space-y-1.5">
                    <PaymentOption
                      icon={Banknote}
                      label={`Pix (${Math.round(PIX_EXTRA_DISCOUNT * 100)}% de desconto extra)`}
                      selected={paymentMethod === "pix"}
                      onClick={() => setPaymentMethod("pix")}
                    />
                    <PaymentOption
                      icon={CreditCard}
                      label="Cartão de crédito parcelado"
                      selected={paymentMethod === "cartao"}
                      onClick={() => setPaymentMethod("cartao")}
                    />
                    {pricing.canUseBoletoFaturado && (
                      <PaymentOption
                        icon={FileText}
                        label="Boleto Faturado a Prazo (14/28 dias)"
                        selected={paymentMethod === "boleto_faturado"}
                        onClick={() => setPaymentMethod("boleto_faturado")}
                      />
                    )}
                  </div>
                </div>

                <div className="space-y-1 rounded-xl bg-background p-3 text-sm">
                  <div className="flex justify-between text-text-muted">
                    <span>Subtotal (já com {Math.round(pricing.discountPct * 100)}% do plano)</span>
                    <span>{formatBRL(subtotalCents)}</span>
                  </div>
                  {paymentMethod === "pix" && (
                    <div className="flex justify-between text-success">
                      <span>Desconto Pix ({Math.round(PIX_EXTRA_DISCOUNT * 100)}%)</span>
                      <span>-{formatBRL(subtotalCents - applyPixDiscount(subtotalCents))}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-text-muted">
                    <span>Frete estimado</span>
                    <span>{shippingCents > 0 ? formatBRL(shippingCents) : "Informe o CEP"}</span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-1 text-sm font-semibold text-text">
                    <span>Total</span>
                    <span>{formatBRL(totalCents)}</span>
                  </div>
                </div>

                <button
                  onClick={handleCheckout}
                  disabled={checkout.isPending}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-success px-4 py-3 text-sm font-semibold text-success-foreground shadow-card transition-shadow hover:shadow-card-hover disabled:opacity-60"
                >
                  {checkout.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Fechar Pedido
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function PaymentOption({
  icon: Icon,
  label,
  selected,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors",
        selected ? "border-primary bg-primary/5 text-primary" : "border-border text-text hover:bg-background"
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {label}
    </button>
  );
}
