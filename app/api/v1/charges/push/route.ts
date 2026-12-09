import { NextResponse } from "next/server";
import { sendPeyPushNotification } from "@/lib/pey";
import { getChargeByChargeId, updateChargeStatusRecord } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      charge_id?: string;
      phoneNumber?: string;
    };

    const chargeId = String(body.charge_id ?? "").trim();
    const digits = String(body.phoneNumber ?? "").replace(/\D/g, "");

    if (!chargeId) {
      return NextResponse.json(
        { error: "Falta charge_id del cobro." },
        { status: 400 }
      );
    }

    if (!/^[0-9]{10}$/.test(digits)) {
      return NextResponse.json(
        { error: "Ingresa tu número celular a 10 dígitos (sin +52 ni espacios)." },
        { status: 400 }
      );
    }

    const charge = await getChargeByChargeId(chargeId);
    if (!charge) {
      return NextResponse.json(
        { error: "Cobro no encontrado." },
        { status: 404 }
      );
    }

    if (charge.status === "PAID") {
      return NextResponse.json({ ok: true, already_paid: true, charge });
    }

    if (charge.status === "EXPIRED" || charge.status === "FAILED") {
      return NextResponse.json(
        { error: "Este cobro ya venció. Pide uno nuevo en caja." },
        { status: 400 }
      );
    }

    const push = await sendPeyPushNotification({
      charge_id: charge.charge_id,
      amount: charge.amount,
      phoneNumber: digits,
      concept: charge.concept,
      seller_name: charge.seller_name,
    });

    await updateChargeStatusRecord(charge.charge_id, "PENDING", {
      pey_reference: push.transaction_id,
    });

    return NextResponse.json({
      ok: true,
      transaction_id: push.transaction_id,
      mode: push.mode,
    });
  } catch (error) {
    console.error("[api/charges/push]", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo enviar la notificación CoDi al celular.",
      },
      { status: 500 }
    );
  }
}
