"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Cable,
  CheckCircle2,
  ChevronDown,
  Package,
  Smartphone,
  Volume2,
} from "lucide-react";
import { announcePaymentOnPhone } from "@/lib/browser-soundbox";
import type { HardwareStatus } from "@/lib/types";

const WIRING_ROWS = [
  { esp: "VIN (5V)", amp: "VIN", color: "bg-rose-500", note: "Alimentación 5V USB / Power Bank" },
  { esp: "GND", amp: "GND", color: "bg-slate-400", note: "Tierra común" },
  { esp: "GPIO 25", amp: "LRC (WS)", color: "bg-amber-400", note: "Word Select I2S" },
  { esp: "GPIO 26", amp: "BCLK (SCK)", color: "bg-sky-500", note: "Reloj de Bits I2S" },
  { esp: "GPIO 27", amp: "DIN (SD)", color: "bg-emerald-500", note: "Audio Digital I2S" },
];

export default function BocinaPage() {
  const [status, setStatus] = useState<HardwareStatus | null>(null);
  const [testAmount, setTestAmount] = useState<number>(85);
  const [testing, setTesting] = useState(false);
  const [spokenMsg, setSpokenMsg] = useState<string | null>(null);
  const [mqttStatusMsg, setMqttStatusMsg] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/hardware/test", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { hardware?: HardwareStatus };
      if (data.hardware) setStatus(data.hardware);
    } catch {
      // Ignorar
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const testSpeakerNow = async () => {
    setTesting(true);
    setSpokenMsg(null);
    navigator.vibrate?.(25);

    // 1. Reproducir voz real inmediatamente en el celular (sin esperar al ESP32 físico)
    announcePaymentOnPhone(testAmount);

    try {
      const res = await fetch("/api/v1/hardware/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ping_soundbox",
          amount: testAmount,
        }),
      });
      const data = (await res.json()) as {
        spoken_text?: string;
        mqtt?: { delivered?: boolean; simulated?: boolean; topic?: string; error?: string };
      };
      setSpokenMsg(
        data.spoken_text
          ? `Escuchaste: "${data.spoken_text}"`
          : `Se anunció el cobro de $${testAmount} en este celular.`
      );
      if (data.mqtt) {
        setMqttStatusMsg(
          data.mqtt.delivered
            ? `MQTT enviado a ${data.mqtt.topic}`
            : data.mqtt.simulated
            ? `MQTT en modo simulado (${data.mqtt.topic})`
            : `Error MQTT: ${data.mqtt.error || "desconocido"}`
        );
      }
    } catch {
      setSpokenMsg(`Se anunció el cobro de $${testAmount} en este celular.`);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <header className="bg-purple-header px-4 py-4 text-white shadow-md">
        <p className="text-xs font-bold uppercase tracking-wider text-purple-100">
          Avisos en Voz Alta
        </p>
        <h1 className="text-xl font-black">Mi Bocina de Cobros</h1>
      </header>

      <div className="flex flex-col gap-4 px-4">
        {/* Tarjeta principal: Bocina activa en el celular desde hoy */}
        <section className="rounded-3xl border-2 border-[#DDD0FA] bg-white p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#059669]">
              <Smartphone className="h-6 w-6" />
            </div>
            <div>
              <span className="inline-block rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-extrabold text-[#047857]">
                Lista para usar hoy
              </span>
              <h2 className="mt-1 text-lg font-black text-[#1F1235]">
                Bocina en este celular
              </h2>
              <p className="mt-1 text-sm leading-snug text-[#5E4B7B]">
                Todavía no necesitas la cajita física. Sube el volumen de tu
                teléfono y aquí escucharás cada pago confirmado.
              </p>
            </div>
          </div>

          <p className="mt-4 text-xs font-extrabold uppercase tracking-wide text-[#5E4B7B]">
            Elige un monto para probar el volumen:
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {[50, 85, 120].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setTestAmount(amt)}
                className={`min-h-[48px] rounded-2xl text-lg font-black transition-all ${
                  testAmount === amt
                    ? "bg-[#7C3AED] text-white shadow-md"
                    : "border border-[#DDD0FA] bg-[#F3EEFF] text-[#4C1D95]"
                }`}
              >
                ${amt}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={testing}
            onClick={testSpeakerNow}
            className="bg-purple-cta tap-target mt-4 flex w-full items-center justify-center gap-2.5 rounded-2xl px-4 py-4 text-lg font-black text-white shadow-lg active:scale-[0.98]"
          >
            <Volume2 className="h-6 w-6" />
            <span>
              {testing
                ? "Reproduciendo..."
                : `Escuchar aviso de $${testAmount}`}
            </span>
          </button>

          {spokenMsg && (
            <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#ECFDF5] p-3 text-sm font-bold text-[#047857]">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>{spokenMsg}</span>
            </div>
          )}
        </section>

        {/* Estado honesto de la cajita física (aún no armada) */}
        <section className="bg-lavender-pill rounded-3xl border border-[#C4B5FD] p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[#5F259F]">
              <Package className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-black text-[#1F1235]">
                  Cajita Bocina de Mostrador
                </h3>
                <span className="rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-extrabold text-[#B45309] ring-1 ring-[#FCD34D]">
                  Por armar
                </span>
              </div>
              <p className="mt-1 text-sm leading-snug text-[#5E4B7B]">
                Cuando conectes tu cajita física (ESP32), hablará sola sobre el
                mostrador al mismo tiempo que tu celular, sin que tengas que
                cambiar nada.
              </p>
            </div>
          </div>
        </section>

        {/* Detalles técnicos guardados en un acordeón limpio para el desarrollador */}
        <details className="rounded-3xl border border-[#DDD0FA] bg-white p-4 shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-extrabold text-[#5F259F]">
            <span className="flex items-center gap-2">
              <Cable className="h-4 w-4" />
              Guía técnica para cuando armes el ESP32 (5 cables)
            </span>
            <ChevronDown className="h-4 w-4" />
          </summary>

          <div className="mt-3 space-y-2 border-t border-[#EAE2FC] pt-3">
            <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-bold">
              <div className="rounded-lg bg-[#FAF8FF] p-1.5 ring-1 ring-[#EAE2FC]">
                Pey: {status?.pey_live_configured ? "LIVE" : "Demo"}
              </div>
              <div className="rounded-lg bg-[#FAF8FF] p-1.5 ring-1 ring-[#EAE2FC]">
                BD: {status?.supabase_configured ? "Supabase" : "Local"}
              </div>
              <div className="rounded-lg bg-[#FAF8FF] p-1.5 ring-1 ring-[#EAE2FC]">
                MQTT: {status?.mqtt_configured ? "Cloud TLS" : "Pendiente"}
              </div>
            </div>
            {mqttStatusMsg && (
              <p className="rounded-lg bg-[#F3EEFF] px-2.5 py-1.5 text-[11px] font-bold text-[#4C1D95]">
                {mqttStatusMsg}
              </p>
            )}
            <p className="text-xs text-[#5E4B7B]">
              Tópico listo:{" "}
              <code className="rounded bg-[#F3EEFF] px-1.5 py-0.5 font-bold text-[#4C1D95]">
                {status?.topic_prefix || "soundbox/puesto01"}/paid
              </code>
            </p>
            {WIRING_ROWS.map((row) => (
              <div
                key={row.esp}
                className="flex items-center justify-between rounded-xl bg-[#FAF8FF] px-3 py-2 text-xs ring-1 ring-[#EAE2FC]"
              >
                <div className="flex items-center gap-2.5">
                  <span className={`h-3 w-3 rounded-full ${row.color}`} />
                  <div>
                    <p className="font-black text-[#1F1235]">
                      {row.esp} → {row.amp}
                    </p>
                    <p className="text-[11px] text-[#5E4B7B]">{row.note}</p>
                  </div>
                </div>
              </div>
            ))}
            <p className="text-[11px] text-[#5E4B7B]">
              Código en{" "}
              <code>firmware/esp32-soundbox/esp32_soundbox.ino</code>.
            </p>
          </div>
        </details>
      </div>
    </div>
  );
}
