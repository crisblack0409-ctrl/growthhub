/**
 * Fundo animado do painel Hero da tela de login — textura industrial em
 * loop, 100% CSS (sem vídeo externo: mantém o CSP estrito do projeto —
 * ver `vercel.json`, `default-src 'self'` — sem depender de um asset de
 * vídeo real que não temos). Duas camadas:
 *   1. Grade diagonal fina, à la "chapa de metal", derivando lentamente
 *      (`animate-drift-slow`) para simular textura de maquinário em
 *      operação sem nunca repetir de forma óbvia.
 *   2. Dois "glows" radiais laranja, parados, dando profundidade — mesmo
 *      efeito de luz usado nos CTAs (`brand-orange-glow`).
 */
export function HeroBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-dark-base">
      <div
        className="absolute inset-[-20%] opacity-[0.18] animate-drift-slow"
        style={{
          backgroundImage:
            "repeating-linear-gradient(135deg, rgba(255,107,0,0.35) 0px, rgba(255,107,0,0.35) 1px, transparent 1px, transparent 28px)," +
            "repeating-linear-gradient(45deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 28px)",
        }}
      />
      <div className="absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full bg-brand-orange/20 blur-[100px]" />
      <div className="absolute -bottom-32 -right-16 h-[380px] w-[380px] rounded-full bg-brand-orange/15 blur-[110px]" />
      <div className="absolute inset-0 bg-gradient-to-t from-dark-base via-dark-base/40 to-transparent" />
    </div>
  );
}
