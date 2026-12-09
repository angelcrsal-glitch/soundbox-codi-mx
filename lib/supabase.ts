import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Charge, ChargeStatus, SellerBreakdown, ShiftSummary } from "./types";
import {
  devCreateCharge,
  devGetCharge,
  devGetChargeByPeyReference,
  devListCharges,
  devRecordWebhookEvent,
  devUpdateChargeStatus,
} from "./dev-store";
import { isPeyLiveConfigured } from "./pey";
import { calculateTerminalFeeSaved, TRADITIONAL_TERMINAL_RATE } from "./spanish-amount";

export const DEFAULT_MERCHANT_ID = "11111111-1111-4111-8111-111111111101";
export const DEFAULT_SHIFT_ID = "22222222-2222-4222-8222-222222222201";

function isPlaceholder(val?: string): boolean {
  return !val || val.startsWith("<") || val.includes("TU_");
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return !isPlaceholder(url) && !isPlaceholder(anon) && !isPlaceholder(serviceKey);
}

export function getServiceSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (isPlaceholder(url) || isPlaceholder(serviceKey)) {
    return null;
  }
  return createClient(url!, serviceKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getBrowserSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (isPlaceholder(url) || isPlaceholder(anon)) {
    return null;
  }
  return createClient(url!, anon!);
}

function normalizeRow(row: Record<string, unknown>): Charge {
  return {
    id: String(row.id),
    charge_id: String(row.charge_id),
    merchant_id: String(row.merchant_id),
    shift_id: row.shift_id ? String(row.shift_id) : null,
    seller_name: String(row.seller_name ?? "Caja Principal"),
    amount: Number(row.amount),
    currency: "MXN",
    concept: String(row.concept ?? "Cobro en mostrador"),
    status: String(row.status) as ChargeStatus,
    pey_reference: row.pey_reference ? String(row.pey_reference) : null,
    qr_payload: String(row.qr_payload),
    payment_url: String(row.payment_url),
    soundbox_announced_at: row.soundbox_announced_at
      ? String(row.soundbox_announced_at)
      : null,
    paid_at: row.paid_at ? String(row.paid_at) : null,
    expires_at: String(row.expires_at),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    mode:
      String(row.pey_reference ?? "").startsWith("PEY-DEMO-") ||
      !isPeyLiveConfigured()
        ? "demo"
        : "live",
  };
}

export async function createChargeRecord(charge: Charge): Promise<Charge> {
  const supabase = getServiceSupabase();
  if (!supabase) {
    return devCreateCharge(charge);
  }

  const { data: existing } = await supabase
    .from("charges")
    .select("*")
    .eq("charge_id", charge.charge_id)
    .maybeSingle();

  if (existing) {
    return normalizeRow(existing);
  }

  const { data, error } = await supabase
    .from("charges")
    .insert({
      charge_id: charge.charge_id,
      merchant_id: charge.merchant_id || DEFAULT_MERCHANT_ID,
      shift_id: charge.shift_id || DEFAULT_SHIFT_ID,
      seller_name: charge.seller_name,
      amount: charge.amount,
      currency: charge.currency,
      concept: charge.concept,
      status: charge.status,
      pey_reference: charge.pey_reference,
      qr_payload: charge.qr_payload,
      payment_url: charge.payment_url,
      expires_at: charge.expires_at,
    })
    .select("*")
    .single();

  if (error || !data) {
    console.error("[supabase] Error insertando cobro, fallback local:", error?.message);
    return devCreateCharge(charge);
  }

  return normalizeRow(data);
}

export async function getChargeByChargeId(chargeId: string): Promise<Charge | null> {
  const supabase = getServiceSupabase();
  if (!supabase) {
    return devGetCharge(chargeId);
  }

  const { data, error } = await supabase
    .from("charges")
    .select("*")
    .eq("charge_id", chargeId)
    .maybeSingle();

  if (error) {
    console.error("[supabase] Error leyendo cobro:", error.message);
    return devGetCharge(chargeId);
  }

  if (!data) {
    return devGetCharge(chargeId);
  }

  return normalizeRow(data);
}

export async function getChargeByPeyReference(
  peyReference: string
): Promise<Charge | null> {
  if (!peyReference) return null;

  const supabase = getServiceSupabase();
  if (!supabase) {
    return devGetChargeByPeyReference(peyReference);
  }

  const { data, error } = await supabase
    .from("charges")
    .select("*")
    .eq("pey_reference", peyReference)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return devGetChargeByPeyReference(peyReference);
  }

  return normalizeRow(data);
}

export async function updateChargeStatusRecord(
  chargeId: string,
  status: ChargeStatus,
  extra?: Partial<Pick<Charge, "paid_at" | "soundbox_announced_at" | "pey_reference">>
): Promise<Charge | null> {
  const supabase = getServiceSupabase();
  if (!supabase) {
    return devUpdateChargeStatus(chargeId, status, extra);
  }

  const patch: Record<string, unknown> = { status };
  if (extra?.paid_at) patch.paid_at = extra.paid_at;
  if (extra?.soundbox_announced_at) {
    patch.soundbox_announced_at = extra.soundbox_announced_at;
  }
  if (extra?.pey_reference) patch.pey_reference = extra.pey_reference;

  const { data, error } = await supabase
    .from("charges")
    .update(patch)
    .eq("charge_id", chargeId)
    .select("*")
    .maybeSingle();

  if (error || !data) {
    return devUpdateChargeStatus(chargeId, status, extra);
  }

  return normalizeRow(data);
}

export async function recordWebhookEventIdempotent(params: {
  event_id: string;
  charge_id: string;
  event_type: string;
  signature_valid: boolean;
  raw_payload: unknown;
}): Promise<{ isNew: boolean }> {
  const supabase = getServiceSupabase();
  if (!supabase) {
    return { isNew: devRecordWebhookEvent(params.event_id) };
  }

  const { error } = await supabase.from("webhook_events").insert({
    event_id: params.event_id,
    charge_id: params.charge_id,
    event_type: params.event_type,
    signature_valid: params.signature_valid,
    raw_payload: params.raw_payload,
  });

  if (error) {
    if (error.code === "23505") {
      return { isNew: false };
    }
    console.error("[supabase] Error registrando webhook_event:", error.message);
    return { isNew: devRecordWebhookEvent(params.event_id) };
  }

  return { isNew: true };
}

export async function listShiftCharges(limit = 50): Promise<{
  charges: Charge[];
  storage_mode: "supabase" | "demo";
}> {
  const supabase = getServiceSupabase();
  if (!supabase) {
    return { charges: devListCharges(limit), storage_mode: "demo" };
  }

  const { data, error } = await supabase
    .from("charges")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !data) {
    return { charges: devListCharges(limit), storage_mode: "demo" };
  }

  return {
    charges: data.map((row) => normalizeRow(row)),
    storage_mode: "supabase",
  };
}

export async function getShiftSummary(): Promise<ShiftSummary> {
  const { charges, storage_mode } = await listShiftCharges(100);

  let totalPaid = 0;
  let paidCount = 0;
  let pendingCount = 0;
  let expiredCount = 0;

  const bySeller = new Map<string, SellerBreakdown>();

  for (const ch of charges) {
    if (ch.status === "PAID") {
      totalPaid += ch.amount;
      paidCount += 1;

      const existing = bySeller.get(ch.seller_name) ?? {
        seller_name: ch.seller_name,
        paid_count: 0,
        total_mxn: 0,
        saved_vs_terminal_mxn: 0,
      };
      existing.paid_count += 1;
      existing.total_mxn = Math.round((existing.total_mxn + ch.amount) * 100) / 100;
      existing.saved_vs_terminal_mxn = calculateTerminalFeeSaved(existing.total_mxn);
      bySeller.set(ch.seller_name, existing);
    } else if (ch.status === "PENDING" || ch.status === "PENDING_RECONCILIATION") {
      pendingCount += 1;
    } else if (ch.status === "EXPIRED" || ch.status === "FAILED") {
      expiredCount += 1;
    }
  }

  const roundedTotal = Math.round(totalPaid * 100) / 100;

  return {
    merchant_name: process.env.NEXT_PUBLIC_MERCHANT_NAME || "Mi Negocio",
    puesto_name: "Caja principal",
    total_paid_mxn: roundedTotal,
    paid_count: paidCount,
    pending_count: pendingCount,
    expired_count: expiredCount,
    average_ticket_mxn:
      paidCount > 0 ? Math.round((roundedTotal / paidCount) * 100) / 100 : 0,
    saved_vs_terminal_mxn: calculateTerminalFeeSaved(roundedTotal),
    terminal_fee_rate: TRADITIONAL_TERMINAL_RATE,
    seller_breakdown: Array.from(bySeller.values()).sort(
      (a, b) => b.total_mxn - a.total_mxn
    ),
    charges,
    storage_mode,
  };
}
