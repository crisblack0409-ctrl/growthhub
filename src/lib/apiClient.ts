/**
 * Cliente HTTP para a API Python (FastAPI) do backend — ver `/backend`.
 *
 * A URL base vem de `VITE_API_BASE_URL` (variável de build do Vite,
 * configurada na Vercel). Enquanto essa variável não existir (backend
 * ainda não hospedado), `isBackendConfigured()` retorna `false` e todo o
 * resto do app continua funcionando normalmente em modo 100% client-side
 * (cálculo local de insumos, upload de logo sem remoção de fundo
 * automática) — a integração é estritamente aditiva, nunca bloqueante.
 */

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, "");

export function isBackendConfigured(): boolean {
  return Boolean(API_BASE_URL);
}

async function readErrorMessage(res: Response): Promise<string> {
  try {
    const data = await res.json();
    return data?.detail || data?.message || `Erro ${res.status}`;
  } catch {
    return `Erro ${res.status}`;
  }
}

/** Envia o logo pro backend, que remove o fundo (rembg) e devolve um PNG transparente pronto pro Decal. */
export async function processLogoOnServer(file: File, removeBackground = true): Promise<Blob> {
  if (!API_BASE_URL) throw new Error("Backend não configurado (VITE_API_BASE_URL ausente).");

  const form = new FormData();
  form.append("file", file);
  form.append("remove_background", String(removeBackground));

  const res = await fetch(`${API_BASE_URL}/api/logo/process`, { method: "POST", body: form });
  if (!res.ok) throw new Error(await readErrorMessage(res));
  return res.blob();
}

export interface PrintSpecPayload {
  spot: "peito-esquerdo" | "frente-central" | "costas" | "manga";
  scale_multiplier: number;
}

export interface TechpackPayload {
  product_type: string;
  size_breakdown: Record<string, number>;
  print_spec?: PrintSpecPayload | null;
  order_reference?: string;
  client_name?: string;
  front_render_base64?: string;
  back_render_base64?: string;
}

/** Gera a ficha técnica em PDF no backend (grade + consumo de materiais + render 3D opcional). */
export async function downloadTechpackPdf(payload: TechpackPayload): Promise<Blob> {
  if (!API_BASE_URL) throw new Error("Backend não configurado (VITE_API_BASE_URL ausente).");

  const res = await fetch(`${API_BASE_URL}/api/techpack/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErrorMessage(res));
  return res.blob();
}

/** Dispara o download de um Blob no navegador (sem depender de link já existente na página). */
export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
