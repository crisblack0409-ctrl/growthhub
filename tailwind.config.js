/** @type {import('tailwindcss').Config} */

// Constantes centrais do tema Dark Industrial / High-Tech — usadas tanto
// pelos tokens semânticos (bg-surface, text-text, bg-primary...) quanto
// pelos aliases literais pedidos no sprint (bg-dark-base, brand-orange,
// text-pure...), para as duas nomenclaturas nunca ficarem fora de sincronia.
const DARK_BASE = "#0B0C10";
const DARK_SURFACE = "#161922";
const DARK_ELEVATED = "#1E2330";
const BORDER_SUBTLE = "#232734";
const BORDER_HIGHLIGHT = "#333A4D";
const BRAND_ORANGE = "#FF6B00";
const BRAND_ORANGE_HOVER = "#E05D00";
const BRAND_ORANGE_GLOW = "rgba(255, 107, 0, 0.15)";
const TEXT_PURE = "#F8FAFC";
const TEXT_MUTED = "#94A3B8";

export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // ---- Tokens semânticos (usados em todo o app: bg-surface, text-text, bg-primary...) ----
        background: DARK_BASE,
        surface: DARK_SURFACE,
        border: BORDER_SUBTLE,
        primary: {
          DEFAULT: BRAND_ORANGE,
          foreground: DARK_BASE,
          dark: BRAND_ORANGE_HOVER,
          hover: BRAND_ORANGE_HOVER,
        },
        success: {
          DEFAULT: "#22C55E",
          foreground: DARK_BASE,
        },
        accent: {
          DEFAULT: "#FF3B5C",
          foreground: "#FFFFFF",
        },
        info: {
          DEFAULT: "#22D3EE",
          foreground: DARK_BASE,
        },
        text: {
          DEFAULT: "#F1F5F9",
          muted: TEXT_MUTED,
        },

        // ---- Aliases literais do prompt de integração (bg-dark-base, brand-orange, text-pure...) ----
        dark: {
          base: DARK_BASE,
          surface: DARK_SURFACE,
          elevated: DARK_ELEVATED,
          subtle: BORDER_SUBTLE,
          highlight: BORDER_HIGHLIGHT,
        },
        brand: {
          orange: BRAND_ORANGE,
          "orange-hover": BRAND_ORANGE_HOVER,
          "orange-glow": BRAND_ORANGE_GLOW,
        },
        pure: TEXT_PURE,
        muted: TEXT_MUTED,
      },
      fontFamily: {
        sans: ["Plus Jakarta Sans", "Inter", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 0 0 rgba(255,255,255,0.04) inset, 0 8px 24px rgba(0,0,0,0.35)",
        "card-hover": "0 1px 0 0 rgba(255,255,255,0.06) inset, 0 14px 34px rgba(0,0,0,0.5)",
        glow: "0 0 20px rgba(255,107,0,0.25)",
        "glow-hover": "0 0 28px rgba(255,107,0,0.4)",
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.25rem",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: 0, transform: "translateY(4px)" },
          to: { opacity: 1, transform: "translateY(0)" },
        },
        "glow-pulse": {
          "0%, 100%": { boxShadow: `0 0 20px ${BRAND_ORANGE_GLOW}` },
          "50%": { boxShadow: "0 0 38px rgba(255, 107, 0, 0.45)" },
        },
        "drift": {
          "0%": { transform: "translate3d(0, 0, 0)" },
          "100%": { transform: "translate3d(-120px, -120px, 0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.18s ease-out",
        "glow-pulse": "glow-pulse 2.6s ease-in-out infinite",
        "drift-slow": "drift 22s linear infinite",
      },
    },
  },
  plugins: [],
};
