import crypto from "node:crypto";
import type { ChargeStatus } from "./types";

const DEFAULT_PEY_BASE_URL = "https://api.pey.mx";

function isPlaceholder(val?: string): boolean {
  return !val || val.startsWith("<") || val.includes("URL_BASE_API_PEY");
}

export function getPeyBaseUrl(): string {
  const configured = process.env.PEY_API_BASE_URL;
  if (configured && !isPlaceholder(configured)) {
    return configured.replace(/\/$/, "");
  }
  return DEFAULT_PEY_BASE_URL;
}

export function isPeyLiveConfigured(): boolean {
  return !isPlaceholder(process.env.PEY_API_KEY);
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

function buildNumericReference(chargeId: string): string {
  const hash = crypto.createHash("sha256").update(chargeId).digest();
  const num = hash.readUInt32BE(0) % 9_000_000 + 1_000_000;
  return String(num).slice(0, 7);
}

async function peyFetch(
  path: string,
  options: {
    method?: "GET" | "POST";
    body?: unknown;
    timeoutMs?: number;
  } = {}
): Promise<Response> {
  const baseUrl = getPeyBaseUrl();
  const apiKey = process.env.PEY_API_KEY!;
  return fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      Accept: "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(options.timeoutMs ?? 9000),
  });
}

export interface PeyChargeCreationResult {
  charge_id: string;
  pey_reference: string;
  qr_payload: string;
  payment_url: string;
  expires_at: string;
  mode: "live" | "demo";
}

export interface PeyPushResult {
  transaction_id: string;
  codi_id?: string;
  mode: "live" | "demo";
}

export interface PeyPaymentLinkResult {
  payment_link_id: string;
  checkout_url: string;
  mode: "live" | "demo";
}

/**
 * Envía una notificación Push CoDi directa al celular (10 dígitos) del cliente vía Banxico.
 */
export async function sendPeyPushNotification(params: {
  charge_id: string;
  amount: number;
  phoneNumber: string;
  concept: string;
  seller_name: string;
}): Promise<PeyPushResult> {
  if (!/^[0-9]{10}$/.test(params.phoneNumber)) {
    throw new Error("El número de celular debe tener exactamente 10 dígitos.");
  }

  if (!isPeyLiveConfigured()) {
    return {
      transaction_id: `PEY-DEMO-PN-${params.charge_id.slice(-6).toUpperCase()}`,
      mode: "demo",
    };
  }

  const res = await peyFetch("/codi/pn", {
    method: "POST",
    body: {
      amount: params.amount,
      phoneNumber: params.phoneNumber,
      concept: params.concept.trim().slice(0, 40) || "Cobro en mostrador",
      expiration: 900,
      numRef: buildNumericReference(params.charge_id),
      metadata: {
        charge_id: params.charge_id,
        seller_name: params.seller_name.slice(0, 100),
        channel: "soundbox-codi-mx",
      },
    },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Pey Push Notification error (${res.status}): ${errText || res.statusText}`
    );
  }

  const data = (await res.json()) as {
    transactionId?: string;
    codiId?: string;
  };

  return {
    transaction_id: String(data.transactionId || data.codiId || params.charge_id),
    codi_id: data.codiId ? String(data.codiId) : undefined,
    mode: "live",
  };
}

/**
 * Crea un Payment Link CoDi oficial de Pey (escaneable/abrible directo en navegador iOS/Android).
 */
export async function createPeyPaymentLink(params: {
  charge_id: string;
  amount: number;
  app_url: string;
  seller_name: string;
}): Promise<PeyPaymentLinkResult> {
  const fallbackUrl = `${params.app_url}/pagar/${params.charge_id}`;
  if (!isPeyLiveConfigured()) {
    return {
      payment_link_id: `PEY-DEMO-LINK-${params.charge_id.slice(-6).toUpperCase()}`,
      checkout_url: fallbackUrl,
      mode: "demo",
    };
  }

  const res = await peyFetch("/payment-link/create", {
    method: "POST",
    body: {
      amount: params.amount,
      successUrl: `${fallbackUrl}?paid=1`,
      backUrl: fallbackUrl,
      hasTip: false,
      clientReferenceId: params.charge_id,
      metadata: {
        charge_id: params.charge_id,
        seller_name: params.seller_name.slice(0, 100),
        channel: "soundbox-codi-mx",
      },
    },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Pey Payment Link error (${res.status}): ${errText || res.statusText}`
    );
  }

  const data = (await res.json()) as { id?: string; url?: string };
  if (!data.id || !data.url) {
    throw new Error("Respuesta inesperada de Pey POST /payment-link/create");
  }

  return {
    payment_link_id: String(data.id),
    checkout_url: String(data.url),
    mode: "live",
  };
}

/**
 * Crea un cobro CoDi en Pey (https://api.pey.mx):
 * - QR CoDi Banxico: POST /codi/qr -> devuelve { id (IDC), qrString }
 * - Push Notification CoDi (si se envía phoneNumber de 10 dígitos): POST /codi/pn -> { transactionId, codiId }
 */
export async function createPeyCodiCharge(params: {
  charge_id: string;
  amount: number;
  concept: string;
  seller_name: string;
  app_url: string;
  phoneNumber?: string;
}): Promise<PeyChargeCreationResult> {
  const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
  const paymentUrl = `${params.app_url}/pagar/${params.charge_id}`;

  if (!isPeyLiveConfigured()) {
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

  if (params.phoneNumber && /^[0-9]{10}$/.test(params.phoneNumber)) {
    const push = await sendPeyPushNotification({
      charge_id: params.charge_id,
      amount: params.amount,
      phoneNumber: params.phoneNumber,
      concept: params.concept,
      seller_name: params.seller_name,
    });

    return {
      charge_id: params.charge_id,
      pey_reference: push.transaction_id,
      qr_payload: paymentUrl,
      payment_url: paymentUrl,
      expires_at: expiresAt,
      mode: "live",
    };
  }

  const safeConcept = params.concept.trim().slice(0, 40) || "Cobro en mostrador";
  const response = await peyFetch("/codi/qr", {
    method: "POST",
    body: {
      amount: params.amount,
      concept: safeConcept,
      expiration: 900,
      numRef: buildNumericReference(params.charge_id),
      generateImage: false,
      metadata: {
        charge_id: params.charge_id,
        seller_name: params.seller_name.slice(0, 100),
        channel: "soundbox-codi-mx",
      },
    },
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(
      `Pey QR CoDi error (${response.status}): ${errText || response.statusText}`
    );
  }

  const data = (await response.json()) as {
    id?: string;
    qrString?: string;
  };

  if (!data.id || !data.qrString) {
    throw new Error("Respuesta inesperada de Pey POST /codi/qr (falta id o qrString)");
  }

  return {
    charge_id: params.charge_id,
    pey_reference: String(data.id),
    qr_payload: String(data.qrString),
    payment_url: paymentUrl,
    expires_at: expiresAt,
    mode: "live",
  };
}

/**
 * Consulta estatus real de una transacción, Payment Link o QR CoDi en Pey para reconciliación:
 * - ULID de 26 caracteres -> GET /transaction/{id} o fallback GET /payment-link/{id}
 * - IDC de QR CoDi -> GET /transaction/codi/qr/{id}
 */
export async function fetchPeyChargeStatus(
  chargeId: string,
  peyReference?: string | null
): Promise<{
  status: ChargeStatus | null;
  paid_at?: string;
  pey_reference?: string;
}> {
  if (!isPeyLiveConfigured() || !peyReference || peyReference.startsWith("PEY-DEMO-")) {
    return { status: null };
  }

  const isUlid = /^[0-9A-HJKMNP-TV-Z]{26}$/.test(peyReference);

  try {
    if (isUlid) {
      const res = await peyFetch(`/transaction/${encodeURIComponent(peyReference)}`, {
        timeoutMs: 7000,
      });

      if (res.ok) {
        const txn = (await res.json()) as {
          id?: string;
          status?: string;
          datePaid?: number;
        };

        const rawStatus = String(txn.status ?? "").toUpperCase();
        if (rawStatus === "PAID") {
          return {
            status: "PAID",
            paid_at: txn.datePaid
              ? new Date(txn.datePaid * 1000).toISOString()
              : new Date().toISOString(),
            pey_reference: txn.id || peyReference,
          };
        }
        if (rawStatus === "FAILED" || rawStatus === "CANCELLED") {
          return { status: "FAILED" };
        }
        return { status: "PENDING" };
      }

      const linkRes = await peyFetch(`/payment-link/${encodeURIComponent(peyReference)}`, {
        timeoutMs: 7000,
      });
      if (!linkRes.ok) return { status: null };
      const link = (await linkRes.json()) as {
        id?: string;
        status?: string;
        transactions?: Array<{ transactionId?: string; datePaid?: number }>;
      };
      const linkStatus = String(link.status ?? "").toUpperCase();
      if (linkStatus === "PAID") {
        const firstTxn = link.transactions?.[0];
        return {
          status: "PAID",
          paid_at: firstTxn?.datePaid
            ? new Date(firstTxn.datePaid * 1000).toISOString()
            : new Date().toISOString(),
          pey_reference: firstTxn?.transactionId || link.id || peyReference,
        };
      }
      return { status: "PENDING" };
    }

    const res = await peyFetch(
      `/transaction/codi/qr/${encodeURIComponent(peyReference)}`,
      { timeoutMs: 7000 }
    );

    if (!res.ok) return { status: null };
    const data = (await res.json()) as {
      items?: Array<{
        id?: string;
        status?: string;
        datePaid?: number;
        metadata?: { externalMetadata?: { charge_id?: string } };
      }>;
    };

    const items = data.items || [];
    const paidTxn = items.find(
      (item) =>
        String(item.status ?? "").toUpperCase() === "PAID" ||
        (!item.status && typeof item.datePaid === "number" && item.datePaid > 0)
    );

    if (paidTxn) {
      return {
        status: "PAID",
        paid_at: paidTxn.datePaid
          ? new Date(paidTxn.datePaid * 1000).toISOString()
          : new Date().toISOString(),
        pey_reference: peyReference,
      };
    }

    return { status: "PENDING" };
  } catch {
    return { status: null };
  }
}

/**
 * Verificación criptográfica HMAC-SHA256 estilo Standard Webhooks usada por Pey:
 * Firma = HMAC_SHA256(secret, `${webhook-id}.${webhook-timestamp}.${rawBody}`)
 */
export function verifyPeyWebhookSignature(params: {
  rawBody: string;
  headers: Headers;
  secret?: string;
}): { valid: boolean; reason?: string } {
  const secret = params.secret ?? process.env.PEY_WEBHOOK_SECRET;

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
