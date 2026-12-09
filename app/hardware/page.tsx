"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ShieldCheck,
  Smartphone,
  Speaker,
  Volume2,
  Wifi,
} from "lucide-react";

interface HardwareHealthResponse {
  hardware?: {
    mqtt_configured: boolean;
    pey_live_configured: boolean;
    supabase_configured: boolean;
  };
}

export default function BocinaPage() {
  const [mqttConfigured, setMqttConfigured] = useState<boolean>(false);
  const [peyLive, setPeyLive] = useState<boolean>(false);
  const [loaded, setLoaded] = useState<boolean>(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/hardware/test", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as HardwareHealthResponse;
      setMqttConfigured(Boolean(data.hardware?.mqtt_configured));
      setPeyLive(Boolean(data.hardware?.pey_live_configured));
    } catch {
      // Ignorar fallo transitorio de red
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  return (
    <div className="flex flex-col gap-5 px-4 pt-6 pb-8">
      {/* Cabecera minimalista */}
      <header>
        <p className="text-xs font-bold uppercase tracking-wider text-[#5F259F]">
          Confirmación por Voz
        </p>
        <h1 className="mt-0.5 text-2xl font-black tracking-tight text-[#111827]">
          Mi Bocina
        </h1>
      </header>

      {/* Estado de la Bocina física de mostrador */}
      <section className="card-clean rounded-3xl p-5">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F5F3FF] text-[#5F259F]">
            <Speaker className="h-6 w-6" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-black text-[#111827]">
                Bocina de Mostrador
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                  !loaded
                    ? "bg-[#F3F4F6] text-[#6B7280]"
                    : mqttConfigured
                      ? "bg-[#ECFDF5] text-[#059669]"
                      : "bg-[#F3F4F6] text-[#374151]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    !loaded
                      ? "bg-[#9CA3AF]"
                      : mqttConfigured
                        ? "bg-[#10B981]"
                        : "bg-[#6B7280]"
                  }`}
                />
                {!loaded
                  ? "Verificando..."
                  : mqttConfigured
                    ? "Lista y en línea"
                    : "Pendiente de red"}
              </span>
            </div>

            <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#4B5563]">
              Anuncia en voz alta cada pago confirmado para que no tengas que
              revisar tu celular mientras atiendes.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#F3F4F6] pt-4 text-xs">
          <div className="flex items-center gap-2 rounded-2xl bg-[#F9FAFB] px-3 py-2.5">
            <Wifi className="h-4 w-4 text-[#059669]" />
            <div>
              <p className="font-bold text-[#111827]">Conexión nube</p>
              <p className="text-[11px] font-medium text-[#6B7280]">
                {mqttConfigured ? "Activa en tiempo real" : "En espera"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl bg-[#F9FAFB] px-3 py-2.5">
            <CheckCircle2 className="h-4 w-4 text-[#5F259F]" />
            <div>
              <p className="font-bold text-[#111827]">Red CoDi®</p>
              <p className="text-[11px] font-medium text-[#6B7280]">
                {peyLive ? "Operación real activa" : "Configurando"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bocina integrada en el teléfono */}
      <section className="card-clean rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#059669]">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[#111827]">
                Aviso en este celular
              </h3>
              <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-extrabold text-[#059669]">
                Activo
              </span>
            </div>
            <p className="mt-1 text-xs font-medium leading-relaxed text-[#6B7280]">
              Mientras mantengas abierta la pantalla de cobro, también
              escucharás el monto confirmado directamente en tu dispositivo.
            </p>
          </div>
        </div>
      </section>

      {/* Recomendación de volumen */}
      <section className="card-clean flex items-start gap-3 rounded-2xl p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3F4F6] text-[#374151]">
          <Volume2 className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-[#111827]">
            Recomendación para mostrador
          </h3>
          <p className="mt-1 text-xs font-medium leading-relaxed text-[#6B7280]">
            Coloca tu Soundbox en un lugar visible y espera el aviso de voz
            junto con la confirmación en pantalla verde antes de entregar.
          </p>
        </div>
      </section>

      <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] font-medium text-[#9CA3AF]">
        <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
        <span>Confirmación cifrada directo desde tu banco · CoDi®</span>
      </div>
    </div>
  );
}
