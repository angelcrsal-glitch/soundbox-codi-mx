"use client";

import { useEffect, useState } from "react";
import {
  Bluetooth,
  CheckCircle2,
  ChevronRight,
  Loader2,
  Speaker,
  Wifi,
} from "lucide-react";

interface BluetoothDeviceLike {
  id?: string;
  name?: string;
}

interface BluetoothNavigatorLike {
  bluetooth?: {
    requestDevice: (options: {
      filters: { namePrefix: string }[];
      optionalServices: string[];
    }) => Promise<BluetoothDeviceLike>;
  };
}

interface SoundboxPairingWizardProps {
  onComplete: (device: { id: string; name: string }) => void;
  onCancel: () => void;
  serviceReady?: boolean;
}

type WizardStep = "power" | "search" | "wifi" | "name" | "done";

const QUICK_LOCATIONS = ["Mostrador", "Caja 1", "Barra", "Entrada"];

export function SoundboxPairingWizard({
  onComplete,
  onCancel,
  serviceReady = true,
}: SoundboxPairingWizardProps) {
  const [step, setStep] = useState<WizardStep>("power");
  const [scanning, setScanning] = useState(false);
  const [hasBluetooth, setHasBluetooth] = useState(false);
  const [bleHint, setBleHint] = useState<string | null>(null);
  const [checkingWifi, setCheckingWifi] = useState(false);
  const [isServiceOnline, setIsServiceOnline] = useState(serviceReady);
  const [deviceName, setDeviceName] = useState("Mostrador");
  const [deviceCode, setDeviceCode] = useState("puesto01");

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      const nav = navigator as unknown as BluetoothNavigatorLike;
      setHasBluetooth(Boolean(nav.bluetooth?.requestDevice));
    }
  }, []);

  useEffect(() => {
    if (step !== "search") return;
    setScanning(true);
    setBleHint(null);
    const timer = window.setTimeout(() => setScanning(false), 1400);
    return () => window.clearTimeout(timer);
  }, [step]);

  const progressPercent =
    step === "power"
      ? 25
      : step === "search" || step === "wifi"
        ? 55
        : step === "name"
          ? 85
          : 100;

  const detectViaBluetooth = async () => {
    setBleHint(null);
    try {
      const nav = navigator as unknown as BluetoothNavigatorLike;
      if (!nav.bluetooth?.requestDevice) {
        setStep("wifi");
        return;
      }
      const found = await nav.bluetooth.requestDevice({
        filters: [{ namePrefix: "Soundbox" }],
        optionalServices: [],
      });
      const detectedCode = found.name
        ? found.name
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, "")
            .slice(0, 24) || "puesto01"
        : "puesto01";
      setDeviceCode(detectedCode);
      setStep("name");
    } catch {
      setBleHint(
        "Si no aparece por Bluetooth, conéctala con WiFi en 3 pasos."
      );
    }
  };

  const confirmWifiConnected = async () => {
    setCheckingWifi(true);
    try {
      const res = await fetch("/api/v1/hardware/test", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          hardware?: { mqtt_configured?: boolean };
        };
        if (typeof data.hardware?.mqtt_configured === "boolean") {
          setIsServiceOnline(data.hardware.mqtt_configured);
        }
      }
    } catch {
      // Continuar al siguiente paso aun con red lenta
    } finally {
      setCheckingWifi(false);
      setStep("name");
    }
  };

  const handleFinish = () => {
    const cleanName = deviceName.trim() || "Mostrador";
    const cleanId =
      deviceCode
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "") || "puesto01";
    onComplete({ id: cleanId, name: cleanName });
    setStep("done");
  };

  return (
    <div className="space-y-5">
      {/* Barra de progreso superior limpia */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F2F4F7]">
        <div
          className="h-full rounded-full bg-[#4F46E5] transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {step === "power" && (
        <div className="flex flex-col items-center py-2 text-center">
          <div className="relative mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-[#EEF2FF] text-[#4F46E5]">
            <span className="absolute inset-0 animate-ping rounded-full bg-[#4F46E5]/15" />
            <Speaker className="relative h-9 w-9" />
          </div>

          <h3 className="text-xl font-black tracking-tight text-[#0F172A]">
            Conecta tu bocina
          </h3>
          <p className="mt-2 max-w-[280px] text-sm font-medium leading-relaxed text-[#64748B]">
            Enchufa tu bocina a la corriente y espera unos segundos hasta
            escuchar el tono de encendido.
          </p>

          <div className="mt-6 w-full space-y-2">
            <button
              type="button"
              onClick={() => setStep("search")}
              className="bg-brand-cta tap-target flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-extrabold text-white shadow-md shadow-indigo-600/20 active:scale-[0.98]"
            >
              <span>Buscar mi bocina</span>
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="w-full py-2 text-xs font-bold text-[#64748B]"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {step === "search" && (
        <div className="flex flex-col items-center py-2 text-center">
          {scanning ? (
            <>
              <div className="relative mb-5 flex h-24 w-24 items-center justify-center">
                <span className="absolute inset-0 animate-ping rounded-full bg-[#4F46E5]/15" />
                <span className="absolute inset-2 animate-pulse rounded-full bg-[#EEF2FF]" />
                <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[#4F46E5] text-white shadow-md">
                  <Wifi className="h-7 w-7" />
                </div>
              </div>
              <h3 className="text-lg font-black text-[#0F172A]">
                Buscando bocina cercana...
              </h3>
              <p className="mt-1.5 text-xs font-medium text-[#64748B]">
                Mantén tu celular cerca de la bocina
              </p>
            </>
          ) : (
            <>
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#EEF2FF] text-[#4F46E5]">
                <Wifi className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-black text-[#0F172A]">
                ¿Cómo quieres conectarla?
              </h3>
              <p className="mt-1 text-xs font-medium text-[#64748B]">
                Elige la opción más rápida para tu celular.
              </p>

              <div className="mt-5 w-full space-y-2.5 text-left">
                {hasBluetooth && (
                  <button
                    type="button"
                    onClick={detectViaBluetooth}
                    className="bg-brand-cta flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-white shadow-sm active:scale-[0.98]"
                  >
                    <div className="flex items-center gap-3">
                      <Bluetooth className="h-5 w-5 shrink-0" />
                      <div>
                        <p className="text-sm font-extrabold">
                          Detectar bocina cerca
                        </p>
                        <p className="text-[11px] font-medium text-indigo-100">
                          Conexión directa por Bluetooth
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setStep("wifi")}
                  className={`flex w-full items-center justify-between rounded-2xl px-4 py-3.5 transition active:scale-[0.98] ${
                    hasBluetooth
                      ? "border border-[#EAECF0] bg-white text-[#0F172A]"
                      : "bg-brand-cta text-white shadow-sm"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Wifi
                      className={`h-5 w-5 shrink-0 ${
                        hasBluetooth ? "text-[#4F46E5]" : "text-white"
                      }`}
                    />
                    <div>
                      <p className="text-sm font-extrabold">
                        Conectar por WiFi
                      </p>
                      <p
                        className={`text-[11px] font-medium ${
                          hasBluetooth ? "text-[#64748B]" : "text-indigo-100"
                        }`}
                      >
                        Funciona en iPhone y Android
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0" />
                </button>
              </div>

              {bleHint && (
                <p className="mt-3 text-xs font-semibold text-[#4F46E5]">
                  {bleHint}
                </p>
              )}

              <button
                type="button"
                onClick={onCancel}
                className="mt-4 py-1 text-xs font-bold text-[#64748B]"
              >
                Cancelar
              </button>
            </>
          )}
        </div>
      )}

      {step === "wifi" && (
        <div className="space-y-4">
          <div className="text-center">
            <h3 className="text-lg font-black text-[#0F172A]">
              Conecta la bocina a tu WiFi
            </h3>
            <p className="mt-1 text-xs font-medium text-[#64748B]">
              Solo toma un momento y queda guardada para siempre.
            </p>
          </div>

          <div className="space-y-3 rounded-2xl border border-[#EAECF0] bg-[#F8FAFC] p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#4F46E5] text-xs font-black text-white">
                1
              </span>
              <p className="text-sm font-medium text-[#0F172A]">
                Abre el <strong>WiFi</strong> de tu celular.
              </p>
            </div>

            <div className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#4F46E5] text-xs font-black text-white">
                2
              </span>
              <p className="text-sm font-medium text-[#0F172A]">
                Toca la red llamada <strong>Soundbox-Setup</strong>.
              </p>
            </div>

            <div className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#4F46E5] text-xs font-black text-white">
                3
              </span>
              <p className="text-sm font-medium text-[#0F172A]">
                Elige el <strong>WiFi de tu negocio</strong> y escribe tu
                contraseña.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={checkingWifi}
            onClick={confirmWifiConnected}
            className="bg-brand-cta tap-target flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-extrabold text-white shadow-md shadow-indigo-600/20 active:scale-[0.98] disabled:opacity-60"
          >
            {checkingWifi ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Verificando conexión...</span>
              </>
            ) : (
              <span>Ya la conecté al WiFi</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setStep("search")}
            className="w-full py-1 text-center text-xs font-bold text-[#64748B]"
          >
            Volver
          </button>
        </div>
      )}

      {step === "name" && (
        <div className="space-y-4">
          <div className="text-center">
            <h3 className="text-lg font-black text-[#0F172A]">
              ¿Dónde vas a colocar tu bocina?
            </h3>
            <p className="mt-1 text-xs font-medium text-[#64748B]">
              Elige un nombre fácil para identificarla en tu negocio.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {QUICK_LOCATIONS.map((loc) => {
              const selected = deviceName === loc;
              return (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setDeviceName(loc)}
                  className={`rounded-2xl py-2.5 text-xs font-extrabold transition active:scale-95 ${
                    selected
                      ? "bg-[#EEF2FF] text-[#4F46E5] ring-1 ring-[#4F46E5]"
                      : "border border-[#EAECF0] bg-white text-[#0F172A]"
                  }`}
                >
                  {loc}
                </button>
              );
            })}
          </div>

          <label className="block text-xs font-bold text-[#475569]">
            Nombre de tu bocina
            <input
              type="text"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              placeholder="Ej. Mostrador"
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
            />
          </label>

          <details className="rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs text-[#64748B]">
            <summary className="cursor-pointer font-semibold">
              ¿Tienes más de una bocina? Ingresar código
            </summary>
            <input
              type="text"
              value={deviceCode}
              onChange={(e) => setDeviceCode(e.target.value)}
              placeholder="puesto01"
              className="mt-2 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-bold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
            />
          </details>

          <button
            type="button"
            onClick={handleFinish}
            className="bg-brand-cta tap-target w-full rounded-full py-3.5 text-sm font-extrabold text-white shadow-md shadow-indigo-600/20 active:scale-[0.98]"
          >
            Finalizar conexión
          </button>
        </div>
      )}

      {step === "done" && (
        <div className="flex flex-col items-center py-3 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#ECFDF5] text-[#10B981]">
            <CheckCircle2 className="h-9 w-9" />
          </div>

          <h3 className="text-xl font-black text-[#0F172A]">
            ¡Tu bocina está lista!
          </h3>
          <p className="mt-2 max-w-[270px] text-sm font-medium leading-relaxed text-[#64748B]">
            Cada vez que recibas un pago, tu bocina{" "}
            <strong className="text-[#0F172A]">
              {deviceName.trim() || "Mostrador"}
            </strong>{" "}
            te avisará en voz alta al instante.
          </p>

          {!isServiceOnline && (
            <p className="mt-3 rounded-xl bg-[#FFFBEB] px-3 py-2 text-[11px] font-semibold text-[#B45309]">
              Mientras tanto, también escucharás los avisos directo en tu
              celular.
            </p>
          )}

          <button
            type="button"
            onClick={onCancel}
            className="bg-brand-cta tap-target mt-6 w-full rounded-full py-3.5 text-sm font-extrabold text-white"
          >
            Listo
          </button>
        </div>
      )}
    </div>
  );
}
