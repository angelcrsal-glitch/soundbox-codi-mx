import { NextResponse } from "next/server";
import { settleChargeAndNotifySoundbox } from "@/lib/charge-orchestrator";
import { getMqttTopicPrefix, isMqttConfigured, publishSoundboxPayment } from "@/lib/mqtt";
import { getPublicAppUrl, isPeyLiveConfigured } from "@/lib/pey";
import { buildSoundboxPhrase } from "@/lib/spanish-amount";
import { getShiftSummary, isSupabaseConfigured, updateChargeStatusRecord } from "@/lib/supabase";

export async function GET(request: Request) {
  const summary = await getShiftSummary();
  return NextResponse.json({
    hardware: {
      mqtt_configured: isMqttConfigured(),
      pey_live_configured: isPeyLiveConfigured(),
      supabase_configured: isSupabaseConfigured(),
      topic_prefix: getMqttTopicPrefix(),
      app_url: getPublicAppUrl(request.headers.get("origin")),
    },
    summary,
  });
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Simulación deshabilitada en producción" },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      action?: "simulate_paid" | "simulate_expired" | "ping_soundbox";
      charge_id?: string;
      amount?: number;
    };

    const action = body.action || "ping_soundbox";
    const origin = request.headers.get("origin");

    if (action === "simulate_expired" && body.charge_id) {
      const updated = await updateChargeStatusRecord(body.charge_id, "EXPIRED");
      return NextResponse.json({ ok: true, charge: updated });
    }

    if (action === "simulate_paid" && body.charge_id) {
      const settled = await settleChargeAndNotifySoundbox({
        charge_id: body.charge_id,
        event_id: `demo_evt_${Date.now()}`,
        origin,
      });

      if (!settled) {
        return NextResponse.json(
          { error: "Cobro no encontrado" },
          { status: 404 }
        );
      }

      return NextResponse.json({
        ok: true,
        charge: settled.charge,
        mqtt: settled.mqtt,
      });
    }

    const testAmount =
      body.amount && Number.isFinite(body.amount) && body.amount > 0
        ? Math.round(body.amount * 100) / 100
        : 85;
    const appUrl = getPublicAppUrl(origin);
    const spokenText = buildSoundboxPhrase(testAmount);

    const mqtt = await publishSoundboxPayment({
      event_id: `ping_${Date.now()}`,
      charge_id: `ping_test_${Date.now().toString(36)}`,
      amount: testAmount,
      currency: "MXN",
      spoken_text: spokenText,
      audio_url: `${appUrl}/api/v1/tts?amount=${encodeURIComponent(String(testAmount))}`,
      seller_name: "Prueba de Hardware",
      paid_at: new Date().toISOString(),
    });

    return NextResponse.json({
      ok: true,
      spoken_text: spokenText,
      mqtt,
    });
  } catch (error) {
    console.error("[api/hardware/test]", error);
    return NextResponse.json(
      { error: "Error ejecutando prueba de Soundbox" },
      { status: 500 }
    );
  }
}
