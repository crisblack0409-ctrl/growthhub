"""
API de Webhooks & Leads
=========================

Endpoint de recepção de leads (ManyChat / WhatsApp / Meta Graph API) —
equivalente em Python ao `server/functions/webhooks/leadWebhook.ts`
(Node/Express) já existente no projeto. Mantemos as duas versões porque o
webhook Node já está em uso em produção; este router Python é o ponto de
partida caso o time opte por migrar/consolidar o backend em FastAPI.

Responsabilidades (mesmas do handler Node, para manter paridade):
    1. Validar autenticidade via assinatura HMAC por tenant
       (`X-ConfexBrasil-Signature`).
    2. Normalizar o payload do ManyChat para um formato único de lead.
    3. Persistir no Supabase (`leads` + `lead_events`) via service role key.
    4. Responder rápido e usar o código de status certo: 2xx mesmo em erro
       de negócio recuperável (evita retry agressivo do provedor), 5xx só
       para falha real de infraestrutura (sinaliza pro provedor reenviar).
"""

from __future__ import annotations

import hashlib
import hmac
import os
from datetime import datetime, timezone
from typing import Any, Literal

from fastapi import APIRouter, Header, HTTPException, Request
from pydantic import BaseModel

router = APIRouter(prefix="/webhooks", tags=["webhooks"])

_SIGNATURE_HEADER = "x-confexbrasil-signature"

LeadSource = Literal["whatsapp", "instagram", "manychat", "unknown"]


class NormalizedLead(BaseModel):
    tenant_id: str
    name: str
    phone: str | None
    source: LeadSource
    raw_payload: dict[str, Any]


def _get_supabase_client():
    """
    Import + criação tardia do client — evita exigir as variáveis de
    ambiente do Supabase só para importar este módulo (ex: em testes
    unitários do `nesting_calculator`/`image_processor`, que não tocam
    banco nenhum).
    """
    from supabase import Client, create_client

    url = os.environ["SUPABASE_URL"]
    service_role_key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]  # nunca expor no client/frontend
    return create_client(url, service_role_key)


def is_valid_signature(raw_body: bytes, signature_header: str | None, secret: str) -> bool:
    """Compara HMAC-SHA256(raw_body, secret) com o header recebido, em tempo constante."""
    if not signature_header:
        return False
    expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature_header)


async def get_tenant_webhook_secret(tenant_id: str) -> str | None:
    supabase = _get_supabase_client()
    resp = (
        supabase.table("webhook_keys")
        .select("key_hash")
        .eq("tenant_id", tenant_id)
        .is_("revoked_at", "null")
        .maybe_single()
        .execute()
    )
    if not resp or not resp.data:
        return None
    return resp.data["key_hash"]


def normalize_manychat_payload(tenant_id: str, payload: dict[str, Any]) -> NormalizedLead:
    subscriber = payload.get("subscriber") or {}

    name = (
        (subscriber.get("name") or "").strip()
        or " ".join(filter(None, [subscriber.get("first_name"), subscriber.get("last_name")])).strip()
        or "Lead sem nome"
    )

    if subscriber.get("ig_username"):
        source: LeadSource = "instagram"
    elif subscriber.get("phone"):
        source = "whatsapp"
    else:
        source = "manychat"

    return NormalizedLead(
        tenant_id=tenant_id,
        name=name,
        phone=subscriber.get("phone"),
        source=source,
        raw_payload=payload,
    )


async def upsert_lead_and_log_event(lead: NormalizedLead) -> str:
    supabase = _get_supabase_client()

    lead_id: str | None = None
    if lead.phone:
        existing = (
            supabase.table("leads")
            .select("id")
            .eq("tenant_id", lead.tenant_id)
            .eq("phone", lead.phone)
            .maybe_single()
            .execute()
        )
        if existing and existing.data:
            lead_id = existing.data["id"]

    if lead_id:
        supabase.table("leads").update(
            {"updated_at": datetime.now(timezone.utc).isoformat()}
        ).eq("id", lead_id).execute()
    else:
        inserted = (
            supabase.table("leads")
            .insert(
                {
                    "tenant_id": lead.tenant_id,
                    "name": lead.name,
                    "phone": lead.phone,
                    "source": lead.source,
                    "stage": "novo",
                }
            )
            .execute()
        )
        lead_id = inserted.data[0]["id"]

    supabase.table("lead_events").insert(
        {
            "lead_id": lead_id,
            "tenant_id": lead.tenant_id,
            "payload_jsonb": lead.raw_payload,
            "received_at": datetime.now(timezone.utc).isoformat(),
        }
    ).execute()

    return lead_id


@router.post("/leads/{tenant_id}")
async def lead_webhook(
    tenant_id: str,
    request: Request,
    x_confexbrasil_signature: str | None = Header(default=None, alias=_SIGNATURE_HEADER),
):
    raw_body = await request.body()

    try:
        secret = await get_tenant_webhook_secret(tenant_id)
    except KeyError as exc:
        # Variável de ambiente do Supabase ausente — erro de configuração do
        # servidor, não do chamador: 500 é o código correto aqui.
        raise HTTPException(status_code=500, detail=f"Configuração ausente: {exc}") from exc

    if not secret:
        raise HTTPException(status_code=404, detail="Tenant não encontrado ou webhook revogado.")

    if not is_valid_signature(raw_body, x_confexbrasil_signature, secret):
        raise HTTPException(status_code=401, detail="Assinatura inválida.")

    payload = await request.json()
    normalized = normalize_manychat_payload(tenant_id, payload)

    try:
        lead_id = await upsert_lead_and_log_event(normalized)
    except Exception as exc:  # noqa: BLE001 — erro de infraestrutura: sinaliza retry ao provedor
        raise HTTPException(status_code=500, detail="Erro interno ao processar o webhook.") from exc

    # Alerta em tempo real: Supabase Realtime já notifica quem estiver
    # inscrito no canal `leads:{tenant_id}` via trigger de banco, sem
    # precisar de nada extra aqui.
    return {"ok": True, "lead_id": lead_id, "stage": "novo"}
