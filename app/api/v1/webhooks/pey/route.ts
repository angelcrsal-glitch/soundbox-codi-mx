import { NextResponse } from "next/server";
import { settleChargeAndNotifySoundbox } from "@/lib/charge-orchestrator";
import { verifyPeyWebhookSignature } from "@/lib/pey";
import {
  recordWebhookEventIdempotent,
  updateChargeStatusRecord,
} from "@/lib/supabase";

interface PeyWebhookPayload {
  id?: string;
  event_id?: string;
  type?: string;
  event?: string;
  data?: {
    id?: string;
    charge_id?: string;
    external_id?: string;
    status?: string;
    paid_at?: string;
  };
  charge_id?: string;
  external_id?: string;
  status?: string;
}

export async function POST(request: Request) {
  const rawBody = await request.text();

  const verification = verifyPeyWebhookSignature({
    rawBody,
    headers: request.headers,
  });

  if (!verification.valid) {
    return NextResponse.json(
      { error: verification.reason || "Firma HMAC inválida" },
      { status: 401 }
    );
  }

  let payload: PeyWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as PeyWebhookPayload;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const eventId =
    request.headers.get("webhook-id") ||
    payload.event_id ||
    payload.id ||
    `evt_${Date.now()}`;

  const chargeId =
    payload.data?.external_id ||
    payload.data?.charge_id ||
    payload.external_id ||
    payload.charge_id;

  if (!chargeId) {
    return NextResponse.json(
      { error: "Falta charge_id/external_id en el webhook" },
      { status: 400 }
    );
  }

  const eventType = String(
    payload.type || payload.event || payload.data?.status || payload.status || "charge.paid"
  );

  const { isNew } = await recordWebhookEventIdempotent({
    event_id: eventId,
    charge_id: chargeId,
    event_type: eventType,
    signature_valid: true,
    raw_payload: payload,
  });

  if (!isNew) {
    return NextResponse.json({
      ok: true,
      deduplicated: true,
      event_id: eventId,
      charge_id: chargeId,
    });
  }

  const normalized = eventType.toUpperCase();
  if (
    normalized.includes("PAID") ||
    normalized.includes("LIQUIDATED") ||
    normalized.includes("COMPLETED")
  ) {
    const settled = await settleChargeAndNotifySoundbox({
      charge_id: chargeId,
      event_id: eventId,
      origin: request.headers.get("origin"),
      pey_reference: payload.data?.id,
      paid_at: payload.data?.paid_at,
    });

    if (!settled) {
      return NextResponse.json(
        { error: "Cobro no encontrado", charge_id: chargeId },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      status: settled.charge.status,
      charge: settled.charge,
      mqtt: settled.mqtt,
    });
  }

  if (normalized.includes("EXPIRED")) {
    const updated = await updateChargeStatusRecord(chargeId, "EXPIRED");
    return NextResponse.json({ ok: true, status: "EXPIRED", charge: updated });
  }

  if (normalized.includes("FAILED") || normalized.includes("REJECTED")) {
    const updated = await updateChargeStatusRecord(chargeId, "FAILED");
    return NextResponse.json({ ok: true, status: "FAILED", charge: updated });
  }

  return NextResponse.json({ ok: true, ignored: true, event_type: eventType });
}
