"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ChevronRight, Plus, Volume2, X } from "lucide-react";
import { SoundboxPairingWizard } from "@/components/hardware/SoundboxPairingWizard";
import { BrandLogo } from "@/components/mobile/BrandLogo";
import { Icon3D } from "@/components/mobile/Icon3D";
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

  const isConnected = loaded && serviceReady && config.devices.length > 0;

  return (
    <div className="flex flex-col gap-4 px-4 pt-6 pb-8">
      {/* Cabecera compacta */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BrandLogo size="sm" />
          <h1 className="text-2xl font-black tracking-tight text-[#0F172A]">
            Soundbox
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowWizard(true)}
          className="card-clean flex h-9 items-center gap-1 rounded-full px-3.5 text-xs font-extrabold text-[#4F46E5] transition active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Conectar</span>
        </button>
      </header>

      {/* Tarjeta principal limpia */}
      <section className="card-clean rounded-3xl p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="icon-3d-well flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl">
              <Icon3D name="soundbox" size={32} />
            </div>
            <h2 className="text-base font-black text-[#0F172A]">
              Tu Soundbox
            </h2>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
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
            {!loaded ? "..." : serviceReady ? "Lista" : "Por conectar"}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
          <div className="flex items-center gap-2 rounded-2xl bg-[#F8FAFC] px-3 py-2.5">
            <Volume2 className="h-4 w-4 shrink-0 text-[#10B981]" />
            <div>
              <p className="font-bold text-[#0F172A]">Avisos por voz</p>
              <p className="text-[11px] font-medium text-[#64748B]">
                {serviceReady ? "Activo" : "En espera"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl bg-[#F8FAFC] px-3 py-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4F46E5]" />
            <div>
              <p className="font-bold text-[#0F172A]">Red CoDi®</p>
              <p className="text-[11px] font-medium text-[#64748B]">
                {peyLive ? "Activa" : "Pendiente"}
              </p>
            </div>
          </div>
        </div>

        {config.devices.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-[#F2F4F7] pt-3.5">
            {config.devices.map((dev) => (
              <div
                key={dev.id}
                className="flex items-center justify-between rounded-xl bg-[#F8FAFC] px-3 py-2.5 text-xs"
              >
                <span className="font-bold text-[#0F172A]">{dev.name}</span>
                <span className="h-2 w-2 rounded-full bg-[#10B981]" />
              </div>
            ))}
          </div>
        )}

        {isConnected ? (
          <button
            type="button"
            onClick={loadStatus}
            className="bg-brand-cta mt-4 flex w-full items-center justify-center gap-2 rounded-full px-4 py-3.5 text-xs font-extrabold text-white shadow-sm shadow-indigo-600/15 transition active:scale-[0.98]"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Conectado</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowWizard(true)}
            className="bg-brand-cta mt-4 flex w-full items-center justify-between rounded-full px-4 py-3.5 text-xs font-extrabold text-white shadow-sm shadow-indigo-600/15 transition active:scale-[0.98]"
          >
            <span>Conectar Soundbox</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </section>

      {/* Respaldo en celular compacto */}
      <section className="card-clean flex items-center justify-between rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <div className="icon-3d-well flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
            <Icon3D name="phone" size={24} />
          </div>
          <h3 className="text-sm font-bold text-[#0F172A]">
            Aviso en este celular
          </h3>
        </div>
        <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-extrabold text-[#047857]">
          Activo
        </span>
      </section>

      {/* Asistente guiado estilo Alexa */}
      {showWizard && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 sm:items-center sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#4F46E5]">
                Configurar Soundbox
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
