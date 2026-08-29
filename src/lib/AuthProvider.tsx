import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  /** true quando o JWT já carrega o claim `tenant_id` (setado pelo Auth Hook). */
  hasTenant: boolean;
  signInWithPassword: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
    metadata?: SignUpMetadata
  ) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  createTenant: (name: string) => Promise<{ error: string | null }>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
}

/** Dados humanizados de cadastro, salvos como `user_metadata` no Supabase Auth. */
export interface SignUpMetadata {
  fullName?: string;
  whatsapp?: string;
  businessProfile?: string;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/**
 * Provider de autenticação. Quando o Supabase não está configurado
 * (`isSupabaseConfigured === false`), o app inteiro roda em modo demo:
 * `session`/`user` ficam nulos, mas `hasTenant` é forçado a `true` para
 * que as telas usem os dados mockados sem exigir login.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const decodedClaims = decodeJwtClaims(session?.access_token);
  const hasTenant = !isSupabaseConfigured || Boolean(decodedClaims?.tenant_id);

  const signInWithPassword: AuthContextValue["signInWithPassword"] = async (email, password) => {
    if (!supabase) return { error: "Supabase não configurado." };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  };

  const signUp: AuthContextValue["signUp"] = async (email, password, metadata) => {
    if (!supabase) return { error: "Supabase não configurado." };
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: metadata?.fullName,
          whatsapp: metadata?.whatsapp,
          business_profile: metadata?.businessProfile,
        },
      },
    });
    return { error: error?.message ?? null };
  };

  const signOut = async () => {
    await supabase?.auth.signOut();
  };

  const resetPassword: AuthContextValue["resetPassword"] = async (email) => {
    if (!supabase) return { error: "Supabase não configurado." };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/`,
    });
    return { error: error?.message ?? null };
  };

  const createTenant: AuthContextValue["createTenant"] = async (name) => {
    if (!supabase) return { error: "Supabase não configurado." };
    const { error } = await supabase.rpc("create_tenant_and_join", { tenant_name: name });
    if (error) return { error: error.message };

    // O claim `tenant_id` só entra no JWT no próximo token — força um refresh
    // de sessão para que o restante do app já enxergue os dados do tenant.
    const { data, error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError) return { error: refreshError.message };
    setSession(data.session);
    return { error: null };
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
        hasTenant,
        signInWithPassword,
        signUp,
        signOut,
        createTenant,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de <AuthProvider>.");
  return ctx;
}

/** Decodifica (sem verificar assinatura — só para leitura de claims no client) o payload de um JWT. */
function decodeJwtClaims(token?: string): Record<string, unknown> | null {
  if (!token) return null;
  try {
    const payload = token.split(".")[1];
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json);
  } catch {
    return null;
  }
}
