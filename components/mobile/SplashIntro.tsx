"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const SPLASH_SESSION_KEY = "soundbox_codi_splash_shown_v2";

export function SplashIntro() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (pathname.startsWith("/pagar")) return;

    try {
      if (window.sessionStorage.getItem(SPLASH_SESSION_KEY) === "1") {
        return;
      }
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      // Continuar si sessionStorage está restringido
    }

    setVisible(true);

    const fadeTimer = window.setTimeout(() => setFading(true), 1050);
    const hideTimer = window.setTimeout(() => setVisible(false), 1400);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [pathname]);

  if (!visible) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Cargando Klin Soundbox"
      className={`fixed inset-0 z-50 mx-auto flex max-w-md flex-col items-center justify-between bg-white px-6 py-12 transition-opacity duration-300 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div />

      <div className="flex flex-col items-center text-center">
        <div className="animate-splash-logo relative mb-6 flex h-24 w-24 items-center justify-center overflow-hidden rounded-[28px] bg-gradient-to-br from-[#6366F1] via-[#4F46E5] to-[#312E81] p-4 shadow-[0_20px_44px_rgba(79,70,229,0.34)]">
          <svg
            viewBox="0 0 120 120"
            fill="none"
            className="relative z-0 h-full w-full"
            aria-hidden="true"
          >
            <rect x="14" y="24" width="50" height="68" rx="11" fill="#FFFFFF" />
            <rect
              x="23"
              y="33"
              width="14"
              height="14"
              rx="4"
              stroke="#3730A3"
              strokeWidth="3.5"
            />
            <rect x="43" y="33" width="12" height="14" rx="4" fill="#EEF2FF" />
            <rect x="23" y="53" width="14" height="14" rx="4" fill="#EEF2FF" />
            <rect x="43" y="53" width="12" height="14" rx="4" fill="#10B981" />
            <rect x="29" y="75" width="20" height="4.5" rx="2.25" fill="#C7D2FE" />
            <path
              d="M75 44C82 52 82 66 75 74"
              stroke="#FFFFFF"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M87 34C98 47 98 71 87 84"
              stroke="#C7D2FE"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <circle cx="96" cy="24" r="6" fill="#10B981" />
          </svg>
          {/* Capa Liquid Glass estilo iPhone */}
          <span
            aria-hidden="true"
            className="iphone-glass-cap pointer-events-none absolute inset-0 z-10 rounded-[inherit]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[42%] rounded-t-[inherit] bg-gradient-to-b from-white/28 via-white/5 to-transparent"
          />
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-extrabold tracking-wide text-[#4F46E5] ring-1 ring-[#E0E7FF]">
          <span>Klin</span>
          <span className="text-[#A5B4FC]">•</span>
          <span>Soundbox</span>
        </div>

        <h1 className="mt-3 text-3xl font-black tracking-tight text-[#0F172A]">
          Klin Soundbox
        </h1>

        <p className="mt-1.5 text-sm font-medium text-[#64748B]">
          Bocina inteligente de cobro por voz · para pagos con CoDi®
        </p>

        <div className="mt-8 h-1 w-36 overflow-hidden rounded-full bg-[#F2F4F7]">
          <div className="h-full w-2/3 animate-pulse rounded-full bg-[#4F46E5]" />
        </div>
      </div>

      <p className="max-w-[260px] text-center text-[11px] font-medium leading-relaxed text-[#94A3B8]">
        Compatible con CoDi® (marca registrada de Banco de México). Proyecto
        independiente.
      </p>
    </div>
  );
}
