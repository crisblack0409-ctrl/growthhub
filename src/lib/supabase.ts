import { createClient } from "@supabase/supabase-js";

/**
 * Cliente Supabase do lado do browser.
 * Usa a chave anônima (RLS garante isolamento por tenant via JWT) —
 * nunca a service role key aqui.
 *
 * Se as variáveis de ambiente não estiverem definidas (ex: rodando o
 * preview sem backend configurado ainda), exportamos `null` e os módulos
 * caem automaticamente para os dados mockados em `src/lib/mockData.ts`.
 */

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

export const isSupabaseConfigured = Boolean(supabase);
