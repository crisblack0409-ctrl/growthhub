import { Bell, Search, Plus, LogOut } from "lucide-react";
import { useAuth } from "@/lib/AuthProvider";

interface HeaderProps {
  greetingName?: string;
}

/**
 * Cabeçalho humanizado: saudação contextual, busca rápida e ação primária.
 * A saudação varia por horário para reforçar o tom acolhedor do produto.
 */
export function Header({ greetingName }: HeaderProps) {
  const { user, signOut } = useAuth();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const displayName = greetingName ?? user?.email?.split("@")[0] ?? "por aí";

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-surface/80 px-6 backdrop-blur">
      <div>
        <h1 className="text-[15px] font-semibold text-text">
          {greeting}, {displayName} 👋
        </h1>
        <p className="text-xs text-text-muted">
          Aqui está o resumo do seu negócio hoje
        </p>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative hidden sm:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            placeholder="Buscar leads, pedidos, recursos..."
            className="w-72 rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-sm text-text placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <button className="relative flex h-9 w-9 items-center justify-center rounded-xl text-text-muted transition-colors hover:bg-background hover:text-text">
          <Bell className="h-[18px] w-[18px]" />
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-accent" />
        </button>

        <button className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground shadow-glow transition-shadow hover:shadow-glow-hover">
          <Plus className="h-4 w-4" />
          Novo Pedido
        </button>

        {user && (
          <button
            onClick={() => void signOut()}
            title="Sair"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-text-muted transition-colors hover:bg-background hover:text-text"
          >
            <LogOut className="h-[18px] w-[18px]" />
          </button>
        )}
      </div>
    </header>
  );
}
