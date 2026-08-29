import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Shirt,
  BookOpen,
  Settings,
  ChevronsLeft,
  ChevronsRight,
  Sparkles,
  Boxes,
} from "lucide-react";
import { cn } from "@/lib/cn";

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/leads", label: "Pipeline de Leads", icon: Users, badge: "3 novos" },
  { to: "/estudio", label: "Estúdio de Criação", icon: Shirt },
  { to: "/suprimentos", label: "Marketplace de Insumos", icon: Boxes },
  { to: "/recursos", label: "Central de Recursos", icon: BookOpen },
  { to: "/configuracoes", label: "Assinatura & Config.", icon: Settings },
];

/**
 * Sidebar expansível do shell principal.
 * Estado de colapso persiste apenas em memória (evitar localStorage
 * em contextos de preview); em produção, trocar por preferência do usuário.
 */
export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "flex h-screen flex-col border-r border-border bg-surface transition-[width] duration-200 ease-out",
        collapsed ? "w-[76px]" : "w-[272px]"
      )}
    >
      <div className="flex h-16 items-center gap-2 px-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-card">
          <Sparkles className="h-5 w-5" />
        </div>
        {!collapsed && (
          <span className="animate-fade-in truncate text-[15px] font-semibold text-text">
            ConfexBrasil
          </span>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) =>
              cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-text-muted hover:bg-background hover:text-text"
              )
            }
          >
            <item.icon className="h-[18px] w-[18px] shrink-0" />
            {!collapsed && (
              <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                <span className="truncate">{item.label}</span>
                {item.badge && (
                  <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
                    {item.badge}
                  </span>
                )}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-border p-3">
        <button
          onClick={() => setCollapsed((v) => !v)}
          className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm text-text-muted transition-colors hover:bg-background hover:text-text"
        >
          {collapsed ? (
            <ChevronsRight className="h-[18px] w-[18px]" />
          ) : (
            <>
              <ChevronsLeft className="h-[18px] w-[18px]" />
              <span>Recolher</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
