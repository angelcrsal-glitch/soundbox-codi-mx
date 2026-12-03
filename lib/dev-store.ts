import type { Charge, ChargeStatus } from "./types";

interface DevStoreState {
  charges: Map<string, Charge>;
  webhookEvents: Set<string>;
}

const DEFAULT_MERCHANT_ID = "11111111-1111-4111-8111-111111111101";
const DEFAULT_SHIFT_ID = "22222222-2222-4222-8222-222222222201";

declare global {
  var __soundboxDevStore: DevStoreState | undefined;
}

function buildSeedCharges(): Charge[] {
  const now = Date.now();
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const makePaid = (
    suffix: string,
    amount: number,
    concept: string,
    seller: string,
    minutesAgo: number
  ): Charge => {
    const createdAt = new Date(now - minutesAgo * 60_000).toISOString();
    const paidAt = new Date(now - (minutesAgo - 0.2) * 60_000).toISOString();
    const chargeId = `codi_seed_${suffix}`;
    return {
      id: `seed-${suffix}`,
      charge_id: chargeId,
      merchant_id: DEFAULT_MERCHANT_ID,
      shift_id: DEFAULT_SHIFT_ID,
      seller_name: seller,
      amount,
      currency: "MXN",
      concept,
      status: "PAID",
      pey_reference: `PEY-${suffix.toUpperCase()}`,
      qr_payload: `${baseUrl}/pagar/${chargeId}`,
      payment_url: `${baseUrl}/pagar/${chargeId}`,
      soundbox_announced_at: paidAt,
      paid_at: paidAt,
      expires_at: new Date(now + 10 * 60_000).toISOString(),
      created_at: createdAt,
      updated_at: paidAt,
      mode: "demo",
    };
  };

  return [
    makePaid("01", 85, "Orden de 4 tacos al pastor + agua", "Carlos (Mostrador)", 42),
    makePaid("02", 120, "2 tortas especiales + refrescos", "Carlos (Mostrador)", 26),
    makePaid("03", 50, "Esquites grandes + jugo verde", "Ana (Barra)", 11),
  ];
}

export function getDevStore(): DevStoreState {
  if (!globalThis.__soundboxDevStore) {
    const charges = new Map<string, Charge>();
    for (const seed of buildSeedCharges()) {
      charges.set(seed.charge_id, seed);
    }
    globalThis.__soundboxDevStore = {
      charges,
      webhookEvents: new Set<string>(),
    };
  }
  return globalThis.__soundboxDevStore;
}

export function devCreateCharge(charge: Charge): Charge {
  const store = getDevStore();
  const existing = store.charges.get(charge.charge_id);
  if (existing) return existing;
  store.charges.set(charge.charge_id, charge);
  return charge;
}

export function devGetCharge(chargeId: string): Charge | null {
  return getDevStore().charges.get(chargeId) ?? null;
}

export function devGetChargeByPeyReference(peyRef: string): Charge | null {
  for (const ch of getDevStore().charges.values()) {
    if (ch.pey_reference === peyRef) {
      return ch;
    }
  }
  return null;
}

export function devUpdateChargeStatus(
  chargeId: string,
  status: ChargeStatus,
  extra?: Partial<Pick<Charge, "paid_at" | "soundbox_announced_at" | "pey_reference">>
): Charge | null {
  const store = getDevStore();
  const existing = store.charges.get(chargeId);
  if (!existing) return null;

  const updated: Charge = {
    ...existing,
    status,
    paid_at: extra?.paid_at ?? existing.paid_at,
    soundbox_announced_at:
      extra?.soundbox_announced_at ?? existing.soundbox_announced_at,
    pey_reference: extra?.pey_reference ?? existing.pey_reference,
    updated_at: new Date().toISOString(),
  };

  store.charges.set(chargeId, updated);
  return updated;
}

export function devListCharges(limit = 50): Charge[] {
  const all = Array.from(getDevStore().charges.values());
  return all
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    .slice(0, limit);
}

export function devRecordWebhookEvent(eventId: string): boolean {
  const store = getDevStore();
  if (store.webhookEvents.has(eventId)) {
    return false; // ya procesado (idempotente)
  }
  store.webhookEvents.add(eventId);
  return true;
}
