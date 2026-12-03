import { NextResponse } from "next/server";
import { settleChargeAndNotifySoundbox } from "@/lib/charge-orchestrator";
import { verifyPeyWebhookSignature } from "@/lib/pey";
import {
  getChargeByPeyReference,
  recordWebhookEventIdempotent,
  updateChargeStatusRecord,
} from "@/lib/supabase";

interface PeyWebhookPayload {
  id?: string;
  event_id?: string;
  type?: string;
  event?: string;
  // Campos oficiales de Pey: codi.qr.payment_received / codi.pn.payment_received
  amount?: number;
  apiKeyId?: string;
  bankAccountId?: string;
  codiQrId?: string;
  concept?: string;
  datePaid?: number;
  numRef?: string;
  transactionId?: string;
  // Campos oficiales de Pey: payment_link.status_updated
  paymentLinkId?: string;
  clientReferenceId?: string;
  status?: string;
  transactions?: Array<{
    transactionId?: string;
    datePaid?: number;
  }>;
  metadata?: {
    clabe?: string;
    trackingKey?: string;
    externalMetadata?: {
      charge_id?: string;
      [key: string]: unknown;
    };
  };
  // Compatibilidad con payloads genéricos / simulador
  data?: {
    id?: string;
    charge_id?: string;
    external_id?: string;
    status?: string;
    paid_at?: string;
  };
  charge_id?: string;
  external_id?: string;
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
    payload.transactionId ||
    payload.id ||
    `evt_${Date.now()}`;

  // Resolver el charge_id interno desde metadata o buscando por codiQrId / transactionId en BD
  let chargeId =
    payload.metadata?.externalMetadata?.charge_id ||
    payload.clientReferenceId ||
    payload.data?.external_id ||
    payload.data?.charge_id ||
    payload.external_id ||
    payload.charge_id;

  const peyRefLookup =
    payload.codiQrId || payload.transactionId || payload.paymentLinkId;

  if (!chargeId && peyRefLookup) {
    const matched = await getChargeByPeyReference(peyRefLookup);
    if (matched) {
      chargeId = matched.charge_id;
    }
  }

  if (!chargeId) {
    return NextResponse.json(
      {
        error: "No se encontró el cobro asociado al webhook",
        codiQrId: payload.codiQrId || null,
        transactionId: payload.transactionId || null,
      },
      { status: 404 }
    );
  }

  const eventType = String(
    payload.type || payload.event || payload.data?.status || payload.status || "codi.qr.payment_received"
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
  const linkStatus = String(payload.status ?? "").toUpperCase();

  const isPaidEvent =
    normalized === "CODI.QR.PAYMENT_RECEIVED" ||
    normalized === "CODI.PN.PAYMENT_RECEIVED" ||
    (normalized === "PAYMENT_LINK.STATUS_UPDATED" && linkStatus === "PAID") ||
    normalized.includes("PAID") ||
    normalized.includes("LIQUIDATED") ||
    normalized.includes("COMPLETED") ||
    normalized.includes("PAYMENT_RECEIVED");

  if (isPaidEvent) {
    const unixPaid =
      payload.datePaid ?? payload.transactions?.[0]?.datePaid ?? undefined;
    const paidAtIso =
      typeof unixPaid === "number" && Number.isFinite(unixPaid)
        ? new Date(unixPaid * 1000).toISOString()
        : payload.data?.paid_at;

    const settled = await settleChargeAndNotifySoundbox({
      charge_id: chargeId,
      event_id: eventId,
      origin: request.headers.get("origin"),
      pey_reference:
        payload.transactionId || payload.codiQrId || payload.data?.id,
      paid_at: paidAtIso,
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
