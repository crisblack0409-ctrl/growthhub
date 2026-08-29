import { useState } from "react";
import { Download, X, Share } from "lucide-react";
import { toast } from "sonner";
import { usePWAInstallPrompt } from "@/lib/usePWAInstallPrompt";
import { cn } from "@/lib/cn";

/**
 * Banner/botão flutuante de instalação do PWA.
 * - Android/Chrome/Edge: dispara o prompt nativo de instalação.
 * - iOS/Safari: não existe prompt nativo, então mostramos um modal curto
 *   ensinando o usuário a usar "Compartilhar" → "Adicionar à Tela de Início".
 * Fica oculto quando o app já está instalado (modo standalone) ou quando
 * nenhum dos dois caminhos está disponível (ex: já dispensado, ou
 * navegador sem suporte a PWA install).
 */
export function PWAInstallButton() {
  const { canInstall, isIos, installed, promptInstall } = usePWAInstallPrompt();
  const [dismissed, setDismissed] = useState(false);
  const [showIosModal, setShowIosModal] = useState(false);

  if (installed || dismissed || (!canInstall && !isIos)) return null;

  const handleClick = async () => {
    if (isIos) {
      setShowIosModal(true);
      return;
    }
    const outcome = await promptInstall();
    if (outcome === "accepted") {
      toast.success("App instalado! Encontre o ícone na sua tela inicial.");
    }
  };

  return (
    <>
      <div className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-2xl border border-primary/30 bg-surface px-4 py-3 shadow-card-hover animate-fade-in">
        <button
          onClick={handleClick}
          className="flex items-center gap-2 rounded-xl bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground shadow-glow transition-shadow hover:shadow-glow-hover"
        >
          <Download className="h-4 w-4" />
          📲 Instalar App no Celular
        </button>
        <button
          onClick={() => setDismissed(true)}
          title="Dispensar"
          className="text-text-muted hover:text-text"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {showIosModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 shadow-card-hover">
            <div className="mb-4 flex items-start justify-between">
              <h2 className="text-base font-semibold text-text">Instalar no iPhone</h2>
              <button onClick={() => setShowIosModal(false)} className="text-text-muted hover:text-text">
                <X className="h-5 w-5" />
              </button>
            </div>
            <ol className="flex flex-col gap-3 text-sm text-text-muted">
              <li className="flex items-start gap-3">
                <StepBadge n={1} />
                <span>
                  Toque no ícone de <Share className="mb-0.5 inline h-4 w-4 text-primary" /> Compartilhar, na
                  barra do Safari.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <StepBadge n={2} />
                <span>
                  Selecione <strong className="text-text">"Adicionar à Tela de Início"</strong>.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <StepBadge n={3} />
                <span>Confirme em "Adicionar" — pronto, o app fica com ícone próprio no seu celular.</span>
              </li>
            </ol>
            <button
              onClick={() => setShowIosModal(false)}
              className={cn(
                "mt-5 w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-glow transition-shadow hover:shadow-glow-hover"
              )}
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function StepBadge({ n }: { n: number }) {
  return (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
      {n}
    </span>
  );
}
