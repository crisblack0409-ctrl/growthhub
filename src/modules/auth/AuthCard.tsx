import { useState, type FormEvent } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { motion } from "framer-motion";
import { Sparkles, Loader2, Gift, ArrowLeft, Boxes, Zap, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthProvider";
import { cn } from "@/lib/cn";
import { HeroBackground } from "./HeroBackground";

const HERO_BULLETS = [
  { icon: Boxes, label: "Estúdio 3D de mockups em tempo real" },
  { icon: Zap, label: "Ficha técnica e insumos calculados na hora" },
  { icon: ShieldCheck, label: "Desconto automático pra assinante em toda compra" },
];

const BUSINESS_PROFILES = [
  "Uniformes Esportivos",
  "Corporativo",
  "Marca Própria",
  "Costura / Ateliê",
] as const;

/** Aplica a máscara (00) 00000-0000 enquanto o usuário digita. */
function formatWhatsapp(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  const ddd = digits.slice(0, 2);
  const first = digits.slice(2, 7);
  const last = digits.slice(7, 11);

  if (digits.length <= 2) return ddd ? `(${ddd}` : "";
  if (digits.length <= 7) return `(${ddd}) ${first}`;
  return `(${ddd}) ${first}-${last}`;
}

/**
 * Card de autenticação humanizado com abas alternáveis entre "Entrar" e
 * "Criar conta grátis". Substitui a antiga `AuthScreen` (sem opção de
 * cadastro visível) — ver PROMPT DE REFATORAÇÃO CRÍTICA.
 */
export function AuthCard() {
  const [tab, setTab] = useState<"login" | "signup">("login");
  const [forgotPasswordMode, setForgotPasswordMode] = useState(false);

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      {/* Painel Hero — some em telas pequenas, é onde mora a identidade "agência" */}
      <div className="relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-center lg:px-16">
        <HeroBackground />

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="relative z-10 max-w-md"
        >
          <div className="mb-6 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-glow">
            <Sparkles className="h-5 w-5" />
          </div>

          <h1 className="bg-gradient-to-b from-pure to-pure/70 bg-clip-text text-4xl font-bold leading-tight text-transparent">
            Software + insumos pra quem fabrica de verdade.
          </h1>
          <p className="mt-4 text-base text-text-muted">
            Cliente aprova a arte na tela, você produz sem erro — e sua confecção compra
            malha, DTF e sublimação com desconto de assinante direto na plataforma.
          </p>

          <ul className="mt-8 flex flex-col gap-3">
            {HERO_BULLETS.map(({ icon: Icon, label }, i) => (
              <motion.li
                key={label}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.15 + i * 0.1, ease: "easeOut" }}
                className="flex items-center gap-3 text-sm text-text-muted"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand-orange/30 bg-brand-orange/10 text-primary">
                  <Icon className="h-4 w-4" />
                </span>
                {label}
              </motion.li>
            ))}
          </ul>
        </motion.div>
      </div>

      {/* Painel do formulário */}
      <div className="flex items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8 shadow-card"
      >
        <div className="mb-6 flex flex-col items-center gap-2 text-center lg:hidden">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-card">
            <Sparkles className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-semibold text-text">ConfexBrasil</h1>
        </div>

        {forgotPasswordMode ? (
          <ForgotPasswordForm onBack={() => setForgotPasswordMode(false)} />
        ) : (
          <Tabs.Root value={tab} onValueChange={(v) => setTab(v as "login" | "signup")}>
            <Tabs.List className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-border bg-background p-1">
              <Tabs.Trigger
                value="login"
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  tab === "login"
                    ? "bg-primary text-primary-foreground shadow-glow"
                    : "text-text-muted hover:text-text"
                )}
              >
                Já tenho conta
              </Tabs.Trigger>
              <Tabs.Trigger
                value="signup"
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  tab === "signup"
                    ? "bg-primary text-primary-foreground shadow-glow"
                    : "text-text-muted hover:text-text"
                )}
              >
                Criar conta grátis
              </Tabs.Trigger>
            </Tabs.List>

            <Tabs.Content value="login">
              <LoginForm onForgotPassword={() => setForgotPasswordMode(true)} />
            </Tabs.Content>

            <Tabs.Content value="signup">
              <SignUpForm />
            </Tabs.Content>
          </Tabs.Root>
        )}
      </motion.div>
      </div>
    </div>
  );
}

function LoginForm({ onForgotPassword }: { onForgotPassword: () => void }) {
  const { signInWithPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await signInWithPassword(email, password);
    setSubmitting(false);

    if (error) {
      toast.error(error);
      return;
    }
    toast.success("Bem-vindo de volta!");
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <Field label="E-mail">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
          placeholder="voce@empresa.com"
        />
      </Field>
      <Field label="Senha">
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
          placeholder="••••••••"
        />
      </Field>

      <button type="button" onClick={onForgotPassword} className="self-end text-xs text-text-muted hover:text-primary hover:underline">
        Esqueci minha senha
      </button>

      <button type="submit" disabled={submitting} className={cn(primaryButtonClass, "mt-1")}>
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        Entrar
      </button>
    </form>
  );
}

function SignUpForm() {
  const { signUp } = useAuth();
  const [fullName, setFullName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [businessProfile, setBusinessProfile] = useState<string>(BUSINESS_PROFILES[0]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await signUp(email, password, { fullName, whatsapp, businessProfile });
    setSubmitting(false);

    if (error) {
      toast.error(error);
      return;
    }
    toast.success("Conta criada! Verifique seu e-mail se a confirmação estiver ativa.");
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="mb-1 flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2.5 text-xs text-text">
        <Gift className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>
          Cadastre-se e ganhe <strong className="text-primary">7 dias de acesso Pro</strong> + desconto em insumos.
        </span>
      </div>

      <Field label="Nome completo">
        <input
          type="text"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className={inputClass}
          placeholder="Seu nome"
        />
      </Field>

      <Field label="WhatsApp">
        <input
          type="tel"
          required
          inputMode="numeric"
          value={whatsapp}
          onChange={(e) => setWhatsapp(formatWhatsapp(e.target.value))}
          className={inputClass}
          placeholder="(00) 00000-0000"
          maxLength={15}
        />
      </Field>

      <Field label="Perfil de negócio">
        <select
          value={businessProfile}
          onChange={(e) => setBusinessProfile(e.target.value)}
          className={inputClass}
        >
          {BUSINESS_PROFILES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </Field>

      <Field label="E-mail">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
          placeholder="voce@empresa.com"
        />
      </Field>

      <Field label="Senha">
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
          placeholder="••••••••"
        />
      </Field>

      <button type="submit" disabled={submitting} className={cn(primaryButtonClass, "mt-1")}>
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        Criar conta grátis
      </button>
    </form>
  );
}

function ForgotPasswordForm({ onBack }: { onBack: () => void }) {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await resetPassword(email);
    setSubmitting(false);

    if (error) {
      toast.error(error);
      return;
    }
    setSent(true);
    toast.success("Link de recuperação enviado, se o e-mail existir na base.");
  };

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={onBack}
        className="mb-1 flex items-center gap-1.5 text-xs text-text-muted hover:text-text"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Voltar para o login
      </button>

      {sent ? (
        <p className="rounded-xl border border-border bg-background px-3 py-3 text-sm text-text-muted">
          Se <strong className="text-text">{email}</strong> estiver cadastrado, você vai receber um e-mail com o
          link para redefinir sua senha em instantes.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <Field label="E-mail da sua conta">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              placeholder="voce@empresa.com"
            />
          </Field>
          <button type="submit" disabled={submitting} className={primaryButtonClass}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Enviar link de recuperação
          </button>
        </form>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-text-muted">{label}</label>
      {children}
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

const primaryButtonClass =
  "flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-shadow hover:shadow-glow-hover disabled:opacity-60 disabled:shadow-none disabled:animate-none animate-glow-pulse";
