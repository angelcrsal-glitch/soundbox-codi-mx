import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createPeyCodiCharge, getPublicAppUrl } from "@/lib/pey";
import {
  createChargeRecord,
  DEFAULT_MERCHANT_ID,
  DEFAULT_SHIFT_ID,
  getChargeByChargeId,
  listShiftCharges,
} from "@/lib/supabase";
import type { Charge } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const chargeId = searchParams.get("charge_id");

  if (chargeId) {
    const charge = await getChargeByChargeId(chargeId);
    if (!charge) {
      return NextResponse.json(
        { error: "Cobro no encontrado" },
        { status: 404 }
      );
    }
    return NextResponse.json({ charge });
  }

  const { charges, storage_mode } = await listShiftCharges(50);
  return NextResponse.json({ charges, storage_mode });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      amount?: number | string;
      concept?: string;
      seller_name?: string;
      shift_id?: string;
      charge_id?: string;
      phoneNumber?: string;
    };

    const parsedAmount = Number(body.amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 8000) {
      return NextResponse.json(
        {
          error:
            "El monto debe ser mayor a $0 y hasta $8,000 MXN (límite estándar CoDi).",
        },
        { status: 400 }
      );
    }

    const amount = Math.round(parsedAmount * 100) / 100;
    const chargeId =
      body.charge_id && /^codi_[a-zA-Z0-9_-]{6,64}$/.test(body.charge_id)
        ? body.charge_id
        : `codi_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

    const existing = await getChargeByChargeId(chargeId);
    if (existing) {
      return NextResponse.json({ charge: existing, idempotent: true });
    }

    const concept = (body.concept || "Venta en mostrador").trim().slice(0, 60);
    const sellerName = (body.seller_name || "Carlos (Mostrador)")
      .trim()
      .slice(0, 40);
    const appUrl = getPublicAppUrl(request.headers.get("origin"));

    const peyResult = await createPeyCodiCharge({
      charge_id: chargeId,
      amount,
      concept,
      seller_name: sellerName,
      app_url: appUrl,
      phoneNumber: body.phoneNumber,
    });

    const nowIso = new Date().toISOString();
    const newCharge: Charge = {
      id: crypto.randomUUID(),
      charge_id: chargeId,
      merchant_id: DEFAULT_MERCHANT_ID,
      shift_id: body.shift_id || DEFAULT_SHIFT_ID,
      seller_name: sellerName,
      amount,
      currency: "MXN",
      concept,
      status: "PENDING",
      pey_reference: peyResult.pey_reference,
      qr_payload: peyResult.qr_payload,
      payment_url: peyResult.payment_url,
      soundbox_announced_at: null,
      paid_at: null,
      expires_at: peyResult.expires_at,
      created_at: nowIso,
      updated_at: nowIso,
      mode: peyResult.mode,
    };

    const saved = await createChargeRecord(newCharge);
    return NextResponse.json({ charge: saved }, { status: 201 });
  } catch (error) {
    console.error("[api/charges/create]", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo generar el cobro CoDi",
      },
      { status: 500 }
    );
  }
}
