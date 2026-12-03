import crypto from "node:crypto";
import type { ChargeStatus } from "./types";

function isPlaceholder(val?: string): boolean {
  return !val || val.startsWith("<") || val.includes("URL_BASE_API_PEY");
}

export function isPeyLiveConfigured(): boolean {
  return (
    !isPlaceholder(process.env.PEY_API_BASE_URL) &&
    !isPlaceholder(process.env.PEY_API_KEY)
  );
}

export function getPublicAppUrl(originHeader?: string | null): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (envUrl && !isPlaceholder(envUrl)) {
    return envUrl.replace(/\/$/, "");
  }
  if (originHeader) {
    return originHeader.replace(/\/$/, "");
  }
  return "http://localhost:3000";
}

export interface PeyChargeCreationResult {
  charge_id: string;
  pey_reference: string;
  qr_payload: string;
  payment_url: string;
  expires_at: string;
  mode: "live" | "demo";
}

export async function createPeyCodiCharge(params: {
  charge_id: string;
  amount: number;
  concept: string;
  seller_name: string;
  app_url: string;
}): Promise<PeyChargeCreationResult> {
  const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
  const paymentUrl = `${params.app_url}/pagar/${params.charge_id}`;

  if (!isPeyLiveConfigured()) {
    // Modo Día 1 / Demo local: genera un payload CoDi determinístico compatible con el QR visual
    const peyRef = `PEY-DEMO-${params.charge_id.slice(-6).toUpperCase()}`;
    return {
      charge_id: params.charge_id,
      pey_reference: peyRef,
      qr_payload: paymentUrl,
      payment_url: paymentUrl,
      expires_at: expiresAt,
      mode: "demo",
    };
  }

  const baseUrl = process.env.PEY_API_BASE_URL!.replace(/\/$/, "");
  const apiKey = process.env.PEY_API_KEY!;

  const response = await fetch(`${baseUrl}/v1/codi/charges`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "Idempotency-Key": params.charge_id,
    },
    body: JSON.stringify({
      external_id: params.charge_id,
      amount: params.amount,
      currency: "MXN",
      concept: params.concept.slice(0, 40),
      metadata: {
        seller_name: params.seller_name,
        channel: "soundbox-codi-mx",
      },
      redirect_url: paymentUrl,
      expires_in_seconds: 900,
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(
      `Pey API error (${response.status}): ${errText || response.statusText}`
    );
  }

  const data = (await response.json()) as Record<string, unknown>;
  const peyRef = String(data.id ?? data.reference ?? params.charge_id);
  const qrPayload = String(
    data.qr_payload ?? data.codi_qr ?? data.qr_text ?? paymentUrl
  );
  const resolvedUrl = String(data.payment_url ?? data.checkout_url ?? paymentUrl);
  const resolvedExpires = String(data.expires_at ?? expiresAt);

  return {
    charge_id: params.charge_id,
    pey_reference: peyRef,
    qr_payload: qrPayload,
    payment_url: resolvedUrl,
    expires_at: resolvedExpires,
    mode: "live",
  };
}

export async function fetchPeyChargeStatus(chargeId: string): Promise<{
  status: ChargeStatus | null;
  paid_at?: string;
  pey_reference?: string;
}> {
  if (!isPeyLiveConfigured()) {
    return { status: null };
  }

  const baseUrl = process.env.PEY_API_BASE_URL!.replace(/\/$/, "");
  const apiKey = process.env.PEY_API_KEY!;

  try {
    const res = await fetch(`${baseUrl}/v1/codi/charges/${encodeURIComponent(chargeId)}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) return { status: null };
    const data = (await res.json()) as Record<string, unknown>;
    const rawStatus = String(data.status ?? "").toUpperCase();

    if (rawStatus === "PAID" || rawStatus === "LIQUIDATED" || rawStatus === "COMPLETED") {
      return {
        status: "PAID",
        paid_at: data.paid_at ? String(data.paid_at) : new Date().toISOString(),
        pey_reference: data.id ? String(data.id) : undefined,
      };
    }
    if (rawStatus === "EXPIRED") {
      return { status: "EXPIRED" };
    }
    if (rawStatus === "FAILED" || rawStatus === "REJECTED" || rawStatus === "CANCELLED") {
      return { status: "FAILED" };
    }
    return { status: "PENDING" };
  } catch {
    return { status: null };
  }
}

/**
 * Verificación criptográfica HMAC-SHA256 estilo Standard Webhooks:
 * Firma = HMAC_SHA256(secret, `${webhook-id}.${webhook-timestamp}.${rawBody}`)
 * También soporta header simple `x-pey-signature` (hex o sha256=hex) para compatibilidad.
 */
export function verifyPeyWebhookSignature(params: {
  rawBody: string;
  headers: Headers;
  secret?: string;
}): { valid: boolean; reason?: string } {
  const secret = params.secret ?? process.env.PEY_WEBHOOK_SECRET;

  // En modo Día 1 sin secreto productivo, permitimos únicamente simulación explícita local
  if (!secret || isPlaceholder(secret)) {
    const demoBypass = params.headers.get("x-soundbox-demo");
    if (demoBypass === "local-simulator") {
      return { valid: true };
    }
    return {
      valid: false,
      reason: "PEY_WEBHOOK_SECRET no configurado y falta cabecera de simulador",
    };
  }

  const webhookId = params.headers.get("webhook-id");
  const webhookTs = params.headers.get("webhook-timestamp");
  const webhookSig = params.headers.get("webhook-signature");

  if (webhookId && webhookTs && webhookSig) {
    const tsNumber = Number.parseInt(webhookTs, 10);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(tsNumber) || Math.abs(nowSec - tsNumber) > 300) {
      return { valid: false, reason: "Timestamp fuera de ventana (replay protection)" };
    }

    const signedContent = `${webhookId}.${webhookTs}.${params.rawBody}`;
    const rawKey = secret.startsWith("whsec_")
      ? Buffer.from(secret.slice(6), "base64")
      : Buffer.from(secret, "utf8");

    const expectedB64 = crypto
      .createHmac("sha256", rawKey)
      .update(signedContent)
      .digest("base64");

    const signatures = webhookSig.split(" ");
    for (const entry of signatures) {
      const [, provided] = entry.split(",");
      if (!provided) continue;
      const a = Buffer.from(provided);
      const b = Buffer.from(expectedB64);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        return { valid: true };
      }
    }
    return { valid: false, reason: "Firma Standard Webhooks inválida" };
  }

  const simpleSig = params.headers.get("x-pey-signature");
  if (simpleSig) {
    const providedHex = simpleSig.replace(/^sha256=/i, "").trim();
    const expectedHex = crypto
      .createHmac("sha256", secret)
      .update(params.rawBody)
      .digest("hex");

    const a = Buffer.from(providedHex, "utf8");
    const b = Buffer.from(expectedHex, "utf8");
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return { valid: true };
    }
  }

  return { valid: false, reason: "Cabeceras de firma HMAC ausentes o inválidas" };
}

export function signDemoWebhookPayload(
  rawBody: string,
  secret: string,
  webhookId = `msg_${Date.now()}`
): Record<string, string> {
  const ts = String(Math.floor(Date.now() / 1000));
  const rawKey = secret.startsWith("whsec_")
    ? Buffer.from(secret.slice(6), "base64")
    : Buffer.from(secret, "utf8");
  const sig = crypto
    .createHmac("sha256", rawKey)
    .update(`${webhookId}.${ts}.${rawBody}`)
    .digest("base64");

  return {
    "webhook-id": webhookId,
    "webhook-timestamp": ts,
    "webhook-signature": `v1,${sig}`,
  };
}
