import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { settleChargeAndNotifySoundbox } from "@/lib/charge-orchestrator";
import { createPeyCodiCharge, fetchPeyChargeStatus, getPublicAppUrl } from "@/lib/pey";
import {
  createChargeRecord,
  DEFAULT_MERCHANT_ID,
  DEFAULT_SHIFT_ID,
  getChargeByChargeId,
  updateChargeStatusRecord,
} from "@/lib/supabase";
import type { Charge, OfflineQueueItem } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      charge_id?: string;
      charge_ids?: string[];
      items?: OfflineQueueItem[];
    };

    const itemsToProcess: Array<{ charge_id: string; item?: OfflineQueueItem }> = [];

    if (Array.isArray(body.items)) {
      for (const item of body.items) {
        if (item?.charge_id) {
          itemsToProcess.push({ charge_id: item.charge_id, item });
        }
      }
    }
    if (Array.isArray(body.charge_ids)) {
      for (const id of body.charge_ids) {
        if (id) itemsToProcess.push({ charge_id: id });
      }
    }
    if (body.charge_id) {
      itemsToProcess.push({ charge_id: body.charge_id });
    }

    if (itemsToProcess.length === 0) {
      return NextResponse.json(
        { error: "Proporciona charge_id, charge_ids o items para reconciliar." },
        { status: 400 }
      );
    }

    const origin = request.headers.get("origin");
    const appUrl = getPublicAppUrl(origin);
    const reconciled: Charge[] = [];

    for (const entry of itemsToProcess) {
      let existing = await getChargeByChargeId(entry.charge_id);

      // Si el cobro nació completamente sin señal y aún no estaba en servidor, lo registramos ahora
      if (!existing && entry.item) {
        const pey = await createPeyCodiCharge({
          charge_id: entry.item.charge_id,
          amount: entry.item.amount,
          concept: entry.item.concept,
          seller_name: entry.item.seller_name,
          app_url: appUrl,
        });

        existing = await createChargeRecord({
          id: crypto.randomUUID(),
          charge_id: entry.item.charge_id,
          merchant_id: DEFAULT_MERCHANT_ID,
          shift_id: DEFAULT_SHIFT_ID,
          seller_name: entry.item.seller_name || "Carlos (Mostrador)",
          amount: entry.item.amount,
          currency: "MXN",
          concept: entry.item.concept || "Cobro en contingencia offline",
          status: "PENDING",
          pey_reference: pey.pey_reference,
          qr_payload: pey.qr_payload,
          payment_url: pey.payment_url,
          soundbox_announced_at: null,
          paid_at: null,
          expires_at: entry.item.expires_at || pey.expires_at,
          created_at: entry.item.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString(),
          mode: pey.mode,
        });
      }

      if (!existing) continue;

      if (existing.status === "PAID") {
        // Si ya estaba pagado pero la Soundbox no lo anunció, se anuncia sin duplicar
        const settled = await settleChargeAndNotifySoundbox({
          charge_id: existing.charge_id,
          event_id: `reconcile_${existing.charge_id}`,
          origin,
        });
        reconciled.push(settled?.charge ?? existing);
        continue;
      }

      // Consultar estado real en Pey LIVE
      const peyStatus = await fetchPeyChargeStatus(
        existing.charge_id,
        existing.pey_reference
      );
      if (peyStatus.status === "PAID") {
        const settled = await settleChargeAndNotifySoundbox({
          charge_id: existing.charge_id,
          event_id: `reconcile_${existing.charge_id}_${Date.now()}`,
          origin,
          pey_reference: peyStatus.pey_reference,
          paid_at: peyStatus.paid_at,
        });
        reconciled.push(settled?.charge ?? existing);
        continue;
      }

      if (peyStatus.status === "EXPIRED" || peyStatus.status === "FAILED") {
        const updated = await updateChargeStatusRecord(
          existing.charge_id,
          peyStatus.status
        );
        reconciled.push(updated ?? existing);
        continue;
      }

      // Verificar expiración local si aún sigue PENDING
      if (new Date(existing.expires_at).getTime() < Date.now()) {
        const expired = await updateChargeStatusRecord(existing.charge_id, "EXPIRED");
        reconciled.push(expired ?? existing);
        continue;
      }

      reconciled.push(existing);
    }

    return NextResponse.json({
      ok: true,
      reconciled,
    });
  } catch (error) {
    console.error("[api/reconcile]", error);
    return NextResponse.json(
      { error: "Error en reconciliación" },
      { status: 500 }
    );
  }
}
