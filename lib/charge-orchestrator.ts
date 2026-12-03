import { getPublicAppUrl } from "./pey";
import { publishSoundboxPayment, type MqttPublishResult } from "./mqtt";
import { buildSoundboxPhrase } from "./spanish-amount";
import { getChargeByChargeId, updateChargeStatusRecord } from "./supabase";
import type { Charge, SoundboxPaidMessage } from "./types";

export interface SettleChargeResult {
  charge: Charge;
  mqtt: MqttPublishResult | null;
  alreadyAnnounced: boolean;
}

/**
 * Liquida un cobro de forma idempotente y dispara la Soundbox ESP32 si aún no se anunció.
 */
export async function settleChargeAndNotifySoundbox(params: {
  charge_id: string;
  event_id: string;
  origin?: string | null;
  pey_reference?: string;
  paid_at?: string;
}): Promise<SettleChargeResult | null> {
  const existing = await getChargeByChargeId(params.charge_id);
  if (!existing) {
    return null;
  }

  const alreadyAnnounced = Boolean(existing.soundbox_announced_at);
  const nowIso = params.paid_at || new Date().toISOString();

  let mqttResult: MqttPublishResult | null = null;
  let announcedAt = existing.soundbox_announced_at;

  if (!alreadyAnnounced) {
    const appUrl = getPublicAppUrl(params.origin);
    const spokenText = buildSoundboxPhrase(existing.amount);
    const audioUrl = `${appUrl}/api/v1/tts?amount=${encodeURIComponent(
      String(existing.amount)
    )}`;

    const payload: SoundboxPaidMessage = {
      event_id: params.event_id,
      charge_id: existing.charge_id,
      amount: existing.amount,
      currency: "MXN",
      spoken_text: spokenText,
      audio_url: audioUrl,
      seller_name: existing.seller_name,
      paid_at: existing.paid_at || nowIso,
    };

    mqttResult = await publishSoundboxPayment(payload);
    announcedAt = nowIso;
  }

  const updated = await updateChargeStatusRecord(existing.charge_id, "PAID", {
    paid_at: existing.paid_at || nowIso,
    soundbox_announced_at: announcedAt || nowIso,
    pey_reference: params.pey_reference || existing.pey_reference || undefined,
  });

  return {
    charge: updated ?? existing,
    mqtt: mqttResult,
    alreadyAnnounced,
  };
}
