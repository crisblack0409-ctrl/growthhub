import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { Toaster } from "sonner";
import { PWAInstallButton } from "@/components/PWAInstallButton";

/**
 * Shell principal da aplicação autenticada.
 * Sidebar expansível à esquerda + header fixo + área de conteúdo roteada.
 */
export function DashboardLayout() {
  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-text">
      <Sidebar />

      <div className="flex flex-1 flex-col overflow-hidden">
        <Header />

        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>

      <Toaster
        position="bottom-right"
        theme="dark"
        toastOptions={{
          classNames: {
            toast:
              "rounded-xl border border-border bg-surface shadow-card-hover text-sm text-text",
            success: "!text-success",
            error: "!text-accent",
          },
        }}
      />

      <PWAInstallButton />
    </div>
  );
}
