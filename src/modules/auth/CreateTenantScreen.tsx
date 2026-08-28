import { useState, type FormEvent } from "react";
import { Building2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthProvider";

/**
 * Exibida logo após o primeiro login/cadastro, quando o usuário já está
 * autenticado mas ainda não pertence a nenhum tenant (claim `tenant_id`
 * ausente do JWT). Chama a RPC `create_tenant_and_join` — ver migration
 * `secure_tenant_signup_function`.
 */
export function CreateTenantScreen() {
  const { createTenant, signOut } = useAuth();
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await createTenant(name.trim());
    setSubmitting(false);

    if (error) {
      toast.error(error);
      return;
    }
    toast.success("Empresa criada! Preparando seu painel...");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8 shadow-card">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Building2 className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-semibold text-text">Vamos criar sua empresa</h1>
          <p className="text-sm text-text-muted">
            É só isso — em seguida seu painel já vem com o plano Básico ativo.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-text-muted">Nome da empresa</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              placeholder="Ex: Confecção Nova Era"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-glow transition-shadow hover:shadow-glow-hover disabled:opacity-60 disabled:shadow-none"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Criar empresa e continuar
          </button>
        </form>

        <button
          onClick={() => void signOut()}
          className="mt-4 w-full text-center text-xs text-text-muted hover:underline"
        >
          Sair
        </button>
      </div>
    </div>
  );
}
