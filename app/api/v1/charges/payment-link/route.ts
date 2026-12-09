import { NextResponse } from "next/server";
import { createPeyPaymentLink, getPublicAppUrl } from "@/lib/pey";
import { getChargeByChargeId, updateChargeStatusRecord } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { charge_id?: string };
    const chargeId = String(body.charge_id ?? "").trim();

    if (!chargeId) {
      return NextResponse.json(
        { error: "Falta charge_id del cobro." },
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

    const appUrl = getPublicAppUrl(request.headers.get("origin"));
    const link = await createPeyPaymentLink({
      charge_id: charge.charge_id,
      amount: charge.amount,
      app_url: appUrl,
      seller_name: charge.seller_name,
    });

    await updateChargeStatusRecord(charge.charge_id, "PENDING", {
      pey_reference: link.payment_link_id,
    });

    return NextResponse.json({
      ok: true,
      payment_link_id: link.payment_link_id,
      checkout_url: link.checkout_url,
      mode: link.mode,
    });
  } catch (error) {
    console.error("[api/charges/payment-link]", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo generar la liga de pago CoDi.",
      },
      { status: 500 }
    );
  }
}
