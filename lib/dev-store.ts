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

export function getDevStore(): DevStoreState {
  if (!globalThis.__soundboxDevStore) {
    globalThis.__soundboxDevStore = {
      charges: new Map<string, Charge>(),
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
