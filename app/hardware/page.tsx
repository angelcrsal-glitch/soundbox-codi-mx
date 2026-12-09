"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Plus,
  ShieldCheck,
  Smartphone,
  Speaker,
  Volume2,
  X,
} from "lucide-react";
import { SoundboxPairingWizard } from "@/components/hardware/SoundboxPairingWizard";
import { BrandLogo } from "@/components/mobile/BrandLogo";
import { useMerchantConfig } from "@/lib/merchant-config";

interface HardwareHealthResponse {
  hardware?: {
    mqtt_configured: boolean;
    pey_live_configured: boolean;
  };
}

export default function BocinaPage() {
  const { config, updateConfig } = useMerchantConfig();
  const [serviceReady, setServiceReady] = useState<boolean>(false);
  const [peyLive, setPeyLive] = useState<boolean>(false);
  const [loaded, setLoaded] = useState<boolean>(false);
  const [showWizard, setShowWizard] = useState<boolean>(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/hardware/test", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as HardwareHealthResponse;
      setServiceReady(Boolean(data.hardware?.mqtt_configured));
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

  const handlePaired = (device: { id: string; name: string }) => {
    updateConfig((prev) => {
      const others = prev.devices.filter((d) => d.id !== device.id);
      return {
        ...prev,
        devices: [
          ...others,
          {
            id: device.id,
            name: device.name,
            connected: serviceReady,
            addedAt: new Date().toISOString(),
          },
        ],
      };
    });
  };

  return (
    <div className="flex flex-col gap-5 px-4 pt-6 pb-8">
      {/* Cabecera minimalista con logo discreto */}
      <header className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5">
            <BrandLogo size="xs" />
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#4F46E5]">
              Confirmación por Voz
            </p>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-[#0F172A]">
            Mi Bocina
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowWizard(true)}
          className="card-clean flex h-9 items-center gap-1 rounded-full px-3 text-xs font-bold text-[#4F46E5] transition active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Conectar bocina</span>
        </button>
      </header>

      {/* Estado de la Bocina física de mostrador */}
      <section className="card-clean rounded-3xl p-5">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4F46E5]">
            <Speaker className="h-6 w-6" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-black text-[#0F172A]">
                Bocina de Mostrador
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                  !loaded
                    ? "bg-[#F2F4F7] text-[#64748B]"
                    : serviceReady
                      ? "bg-[#ECFDF5] text-[#047857]"
                      : "bg-[#F2F4F7] text-[#334155]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    !loaded
                      ? "bg-[#94A3B8]"
                      : serviceReady
                        ? "bg-[#10B981]"
                        : "bg-[#64748B]"
                  }`}
                />
                {!loaded
                  ? "Verificando..."
                  : serviceReady
                    ? "Lista para sonar"
                    : "Por conectar"}
              </span>
            </div>

            <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#475569]">
              Anuncia en voz alta cada pago confirmado para que no tengas que
              revisar tu celular mientras atiendes.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#F2F4F7] pt-4 text-xs">
          <div className="flex items-center gap-2 rounded-2xl bg-[#F8FAFC] px-3 py-2.5">
            <Volume2 className="h-4 w-4 text-[#10B981]" />
            <div>
              <p className="font-bold text-[#0F172A]">Avisos por voz</p>
              <p className="text-[11px] font-medium text-[#64748B]">
                {serviceReady ? "Lista para sonar" : "En espera"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl bg-[#F8FAFC] px-3 py-2.5">
            <CheckCircle2 className="h-4 w-4 text-[#4F46E5]" />
            <div>
              <p className="font-bold text-[#0F172A]">Red CoDi®</p>
              <p className="text-[11px] font-medium text-[#64748B]">
                {peyLive ? "Pagos activos" : "En configuración"}
              </p>
            </div>
          </div>
        </div>

        {/* Bocinas guardadas con lenguaje simple */}
        {config.devices.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-[#F2F4F7] pt-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Mis bocinas ({config.devices.length})
            </p>
            {config.devices.map((dev) => (
              <div
                key={dev.id}
                className="flex items-center justify-between rounded-xl bg-[#F8FAFC] px-3 py-2.5 text-xs"
              >
                <span className="font-bold text-[#0F172A]">{dev.name}</span>
                <span className="inline-flex items-center gap-1 font-bold text-[#047857]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                  Conectada
                </span>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowWizard(true)}
          className="bg-brand-cta mt-4 flex w-full items-center justify-between rounded-full px-4 py-3 text-xs font-extrabold text-white shadow-sm shadow-indigo-600/15 transition active:scale-[0.98]"
        >
          <span>Conectar o agregar una bocina</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </section>

      {/* Bocina integrada en el teléfono */}
      <section className="card-clean rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#10B981]">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[#0F172A]">
                Aviso en este celular
              </h3>
              <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-extrabold text-[#047857]">
                Activo
              </span>
            </div>
            <p className="mt-1 text-xs font-medium leading-relaxed text-[#64748B]">
              Mientras mantengas abierta la pantalla de cobro, también
              escucharás el monto confirmado directamente en tu celular.
            </p>
          </div>
        </div>
      </section>

      {/* Recomendación de volumen */}
      <section className="card-clean flex items-start gap-3 rounded-2xl p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F2F4F7] text-[#334155]">
          <Volume2 className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-[#0F172A]">
            Recomendación para mostrador
          </h3>
          <p className="mt-1 text-xs font-medium leading-relaxed text-[#64748B]">
            Coloca tu bocina en un lugar visible y espera el aviso de voz junto
            con la pantalla verde antes de entregar.
          </p>
        </div>
      </section>

      <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] font-medium text-[#94A3B8]">
        <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
        <span>Confirmación cifrada directo desde tu banco · CoDi®</span>
      </div>

      {/* Asistente guiado estilo Alexa directo sobre /hardware */}
      {showWizard && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 sm:items-center sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#4F46E5]">
                Configurar bocina
              </span>
              <button
                type="button"
                onClick={() => setShowWizard(false)}
                aria-label="Cerrar"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F2F4F7] text-[#475569]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <SoundboxPairingWizard
              serviceReady={serviceReady}
              onComplete={handlePaired}
              onCancel={() => setShowWizard(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
