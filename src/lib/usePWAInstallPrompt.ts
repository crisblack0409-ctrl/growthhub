import { useEffect, useState, useCallback } from "react";

/** Evento não padronizado no TS lib.dom — tipagem mínima do `beforeinstallprompt`. */
interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

function isIos(): boolean {
  if (typeof window === "undefined") return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    // Safari iOS expõe essa flag em vez do media query acima.
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/**
 * Captura o evento nativo `beforeinstallprompt` (Android/Chrome/Edge) para
 * permitir disparar o prompt de instalação do PWA a partir de um botão
 * próprio, em vez de depender do menu do navegador.
 *
 * No iOS/Safari esse evento não existe — nesse caso `canInstall` fica
 * `false` e `isIos` sinaliza para exibir instruções manuais
 * ("Compartilhar" → "Adicionar à Tela de Início").
 */
export function usePWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isStandalone());

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return null;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return choice.outcome;
  }, [deferredPrompt]);

  return {
    /** true quando o Chrome/Edge/Android já liberou o prompt nativo. */
    canInstall: Boolean(deferredPrompt) && !installed,
    /** true no Safari/iOS, onde não existe prompt nativo — mostrar instruções manuais. */
    isIos: isIos() && !installed,
    /** true quando o app já está rodando instalado (modo standalone). */
    installed,
    promptInstall,
  };
}
