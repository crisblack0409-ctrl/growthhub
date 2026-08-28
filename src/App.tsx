import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { DashboardHome } from "@/modules/dashboard/DashboardHome";
import { CanvasStudio } from "@/modules/customizer/CanvasStudio";
import { LeadsPipeline } from "@/modules/leads/LeadsPipeline";
import { ResourcesCenter } from "@/modules/resources/ResourcesCenter";
import { SupplyMarketplace } from "@/modules/marketplace/SupplyMarketplace";
import { BillingSettings } from "@/modules/billing/BillingSettings";
import { AuthProvider, useAuth } from "@/lib/AuthProvider";
import { AuthScreen } from "@/modules/auth/AuthScreen";
import { CreateTenantScreen } from "@/modules/auth/CreateTenantScreen";
import { isSupabaseConfigured } from "@/lib/supabase";

const queryClient = new QueryClient();

/**
 * Portão de autenticação: decide entre tela de login, tela de criar
 * empresa (usuário logado sem tenant) ou o app propriamente dito.
 * Em modo demo (Supabase não configurado), `hasTenant` é sempre `true`
 * e `user` é `null` — o app abre direto, sem pedir login.
 */
function AuthGate({ children }: { children: React.ReactNode }) {
  const { loading, user, hasTenant } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background text-text-muted">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Carregando sua conta...
      </div>
    );
  }

  // Em modo demo (Supabase não configurado) não há login real, então só
  // aplicamos o gate de autenticação quando o backend está configurado.
  if (isSupabaseConfigured && !user) return <AuthScreen />;
  if (isSupabaseConfigured && !hasTenant) return <CreateTenantScreen />;

  return <>{children}</>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AuthGate>
          <BrowserRouter>
            <Routes>
              <Route element={<DashboardLayout />}>
                <Route path="/" element={<DashboardHome />} />
                <Route path="/leads" element={<LeadsPipeline />} />
                <Route path="/estudio" element={<CanvasStudio />} />
                <Route path="/recursos" element={<ResourcesCenter />} />
                <Route path="/suprimentos" element={<SupplyMarketplace />} />
                <Route path="/configuracoes" element={<BillingSettings />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthGate>
      </AuthProvider>
    </QueryClientProvider>
  );
}
