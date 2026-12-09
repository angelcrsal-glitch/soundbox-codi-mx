"use client";

import { useEffect, useState } from "react";
import { Delete } from "lucide-react";
import { Icon3D } from "@/components/mobile/Icon3D";
import { useMerchantConfig } from "@/lib/merchant-config";

const PIN_SESSION_KEY = "soundbox_pin_unlocked_v1";

export function markPinSessionUnlocked() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(PIN_SESSION_KEY, "1");
  } catch {
    // Ignorar en navegación privada restringida
  }
}

export function clearPinSessionUnlock() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(PIN_SESSION_KEY);
  } catch {
    // Ignorar
  }
}

interface PinGateProps {
  title?: string;
  children: React.ReactNode;
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "DEL"];

export function PinGate({
  title = "Área protegida",
  children,
}: PinGateProps) {
  const { config, hydrated } = useMerchantConfig();
  const [unlocked, setUnlocked] = useState(false);
  const [digits, setDigits] = useState("");
  const [error, setError] = useState<string | null>(null);

  const pinRequired = hydrated && config.securityPin.length === 4;

  useEffect(() => {
    if (!hydrated) return;
    if (config.securityPin.length !== 4) {
      setUnlocked(true);
      return;
    }
    try {
      setUnlocked(window.sessionStorage.getItem(PIN_SESSION_KEY) === "1");
    } catch {
      setUnlocked(false);
    }
  }, [hydrated, config.securityPin]);

  if (!hydrated || !pinRequired || unlocked) {
    return <>{children}</>;
  }

  const handleDigit = (key: string) => {
    navigator.vibrate?.(12);
    setError(null);

    if (key === "DEL") {
      setDigits((prev) => prev.slice(0, -1));
      return;
    }
    if (!key || digits.length >= 4) return;

    const next = `${digits}${key}`;
    setDigits(next);

    if (next.length === 4) {
      if (next === config.securityPin) {
        markPinSessionUnlocked();
        setUnlocked(true);
        setDigits("");
      } else {
        navigator.vibrate?.([60, 40, 60]);
        setError("PIN incorrecto");
        window.setTimeout(() => setDigits(""), 350);
      }
    }
  };

  return (
    <div className="flex min-h-[calc(100dvh-6.25rem)] flex-col items-center justify-between px-6 pt-10 pb-6">
      <div className="flex flex-col items-center text-center">
        <div className="icon-3d-well mb-4 flex h-14 w-14 items-center justify-center rounded-2xl">
          <Icon3D name="lock" size={32} />
        </div>
        <h1 className="text-xl font-black tracking-tight text-[#0F172A]">
          {title}
        </h1>
        <p className="mt-1 text-xs font-medium text-[#64748B]">
          Ingresa tu PIN de 4 dígitos para continuar
        </p>

        {/* 4 indicadores circulares */}
        <div className="mt-6 flex items-center gap-3.5">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < digits.length;
            return (
              <span
                key={idx}
                className={`h-3.5 w-3.5 rounded-full transition-all ${
                  error
                    ? "bg-[#EF4444]"
                    : filled
                      ? "scale-110 bg-[#4F46E5]"
                      : "bg-[#CBD5E1]"
                }`}
              />
            );
          })}
        </div>

        <p className="mt-3 min-h-[18px] text-xs font-bold text-[#EF4444]">
          {error || ""}
        </p>
      </div>

      {/* Teclado numérico plano */}
      <div className="grid w-full max-w-[280px] grid-cols-3 gap-x-4 gap-y-2.5">
        {KEYS.map((key, idx) =>
          key === "" ? (
            <div key={`empty-${idx}`} />
          ) : (
            <button
              key={key}
              type="button"
              onClick={() => handleDigit(key)}
              aria-label={key === "DEL" ? "Borrar" : key}
              className="flex h-14 items-center justify-center rounded-2xl text-2xl font-bold text-[#0F172A] transition select-none active:scale-95 active:bg-[#EEF2FF]"
            >
              {key === "DEL" ? (
                <Delete className="h-6 w-6 text-[#64748B]" />
              ) : (
                <span>{key}</span>
              )}
            </button>
          )
        )}
      </div>
    </div>
  );
}
