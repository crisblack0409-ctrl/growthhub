/**
 * Endpoint de recepção de webhooks de leads (ManyChat / Meta Graph API)
 * -----------------------------------------------------------------
 * Deploy alvo: Cloud Run / Cloud Function (Node.js, runtime HTTP genérico).
 * Compatível com Express, Fastify ou o handler nativo do Cloud Functions
 * (o handler abaixo usa a assinatura (req, res) padrão do Express/Cloud Run).
 *
 * Responsabilidades:
 *  1. Validar autenticidade do webhook (assinatura HMAC por tenant).
 *  2. Normalizar o payload (ManyChat difere de Meta Graph API) para um
 *     formato único de lead.
 *  3. Persistir no Supabase (tabelas `leads` + `lead_events`), respeitando
 *     RLS via service role key (uso restrito a este backend).
 *  4. Responder rápido (< 2s) e devolver 200 mesmo em erros de negócio
 *     recuperáveis, para evitar retries agressivos do provedor — erros
 *     reais de infraestrutura devem retornar 5xx para acionar retry.
 */

import type { Request, Response } from "express";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY! // nunca expor no client
);

// ---------- Tipos de payload normalizado ----------

interface NormalizedLead {
  tenantId: string;
  name: string;
  phone: string | null;
  source: "whatsapp" | "instagram" | "manychat" | "unknown";
  rawPayload: Record<string, unknown>;
}

interface ManyChatPayload {
  subscriber?: {
    id: string;
    name?: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
    ig_username?: string;
  };
  trigger?: string;
  [key: string]: unknown;
}

// ---------- Validação de assinatura ----------

/**
 * Cada tenant tem uma `webhook_key` própria (ver tabela `webhook_keys`).
 * O ManyChat (ou um proxy intermediário) deve enviar o header
 * `X-GrowthHub-Signature` = HMAC-SHA256(body, key), em hex.
 */
function isValidSignature(rawBody: string, signatureHeader: string | undefined, secret: string): boolean {
  if (!signatureHeader) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const receivedBuf = Buffer.from(signatureHeader, "utf8");
  if (expectedBuf.length !== receivedBuf.length) return false;
  return timingSafeEqual(expectedBuf, receivedBuf);
}

async function getTenantWebhookSecret(tenantId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("webhook_keys")
    .select("key_hash")
    .eq("tenant_id", tenantId)
    .is("revoked_at", null)
    .single();

  if (error || !data) return null;
  return data.key_hash;
}

// ---------- Normalização ----------

function normalizeManyChatPayload(tenantId: string, payload: ManyChatPayload): NormalizedLead {
  const sub = payload.subscriber ?? {};
  const name =
    sub.name?.trim() ||
    [sub.first_name, sub.last_name].filter(Boolean).join(" ").trim() ||
    "Lead sem nome";

  const source: NormalizedLead["source"] = sub.ig_username
    ? "instagram"
    : sub.phone
    ? "whatsapp"
    : "manychat";

  return {
    tenantId,
    name,
    phone: sub.phone ?? null,
    source,
    rawPayload: payload as Record<string, unknown>,
  };
}

// ---------- Persistência ----------

async function upsertLeadAndLogEvent(lead: NormalizedLead) {
  // Deduplicação simples por telefone dentro do tenant; ajustar conforme
  // regra de negócio (ex: também considerar ig_username).
  const { data: existing } = lead.phone
    ? await supabase
        .from("leads")
        .select("id")
        .eq("tenant_id", lead.tenantId)
        .eq("phone", lead.phone)
        .maybeSingle()
    : { data: null };

  let leadId = existing?.id as string | undefined;

  if (leadId) {
    await supabase
      .from("leads")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", leadId);
  } else {
    const { data: inserted, error } = await supabase
      .from("leads")
      .insert({
        tenant_id: lead.tenantId,
        name: lead.name,
        phone: lead.phone,
        source: lead.source,
        stage: "novo",
      })
      .select("id")
      .single();

    if (error) throw error;
    leadId = inserted.id;
  }

  await supabase.from("lead_events").insert({
    lead_id: leadId,
    tenant_id: lead.tenantId,
    payload_jsonb: lead.rawPayload,
    received_at: new Date().toISOString(),
  });

  return leadId;
}

// ---------- Handler HTTP ----------

export async function leadWebhookHandler(req: Request, res: Response) {
  try {
    const tenantId = req.params.tenantId ?? (req.query.tenantId as string);
    if (!tenantId) {
      return res.status(400).json({ error: "tenantId ausente na rota do webhook." });
    }

    const secret = await getTenantWebhookSecret(tenantId);
    if (!secret) {
      return res.status(404).json({ error: "Tenant não encontrado ou webhook revogado." });
    }

    const rawBody = JSON.stringify(req.body);
    const signature = req.header("X-GrowthHub-Signature");
    if (!isValidSignature(rawBody, signature, secret)) {
      return res.status(401).json({ error: "Assinatura inválida." });
    }

    const normalized = normalizeManyChatPayload(tenantId, req.body as ManyChatPayload);
    const leadId = await upsertLeadAndLogEvent(normalized);

    // Disparo de alerta em tempo real: Supabase Realtime já notifica
    // qualquer client inscrito no canal `leads:{tenantId}` via trigger
    // de banco (INSERT/UPDATE em `leads`), sem necessidade de código aqui.

    return res.status(200).json({ ok: true, leadId, stage: "novo" });
  } catch (err) {
    console.error("[leadWebhookHandler] erro ao processar webhook:", err);
    // 5xx sinaliza ao provedor (ManyChat) para reenviar o evento.
    return res.status(500).json({ error: "Erro interno ao processar o webhook." });
  }
}

/**
 * Registro de rota (exemplo com Express):
 *
 *   import express from "express";
 *   const app = express();
 *   app.use(express.json());
 *   app.post("/webhooks/leads/:tenantId", leadWebhookHandler);
 *
 * Registro como Cloud Function HTTP (functions.http):
 *
 *   export const leadWebhook = functions.https.onRequest((req, res) => {
 *     // roteamento manual de tenantId via req.path ou query, se não usar Express
 *     return leadWebhookHandler(req as any, res as any);
 *   });
 */
