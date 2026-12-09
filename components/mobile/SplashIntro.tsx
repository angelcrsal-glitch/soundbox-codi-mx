"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const SPLASH_SESSION_KEY = "soundbox_codi_splash_shown_v1";

export function SplashIntro() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    // Nunca retrasar al cliente final que abre una liga de pago /pagar/...
    if (pathname.startsWith("/pagar")) return;

    try {
      if (window.sessionStorage.getItem(SPLASH_SESSION_KEY) === "1") {
        return;
      }
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      // Si sessionStorage no está disponible, mostramos una sola vez al montar
    }

    setVisible(true);

    const fadeTimer = window.setTimeout(() => setFading(true), 1100);
    const hideTimer = window.setTimeout(() => setVisible(false), 1450);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [pathname]);

  if (!visible) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Cargando Soundbox CoDi"
      className={`fixed inset-0 z-50 mx-auto flex max-w-md flex-col items-center justify-between bg-white px-6 py-12 transition-opacity duration-300 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div />

      <div className="flex flex-col items-center text-center">
        {/* Emblema minimalista Soundbox + ondas de confirmación */}
        <div className="animate-splash-logo mb-6 flex h-24 w-24 items-center justify-center rounded-[28px] bg-gradient-to-br from-[#6D28D9] to-[#43147B] p-4 shadow-[0_18px_40px_rgba(95,37,159,0.28)]">
          <svg
            viewBox="0 0 120 120"
            fill="none"
            className="h-full w-full"
            aria-hidden="true"
          >
            <rect x="14" y="24" width="50" height="68" rx="11" fill="#FFFFFF" />
            <rect
              x="23"
              y="33"
              width="14"
              height="14"
              rx="4"
              stroke="#4C1D95"
              strokeWidth="3.5"
            />
            <rect x="43" y="33" width="12" height="14" rx="4" fill="#EDE9FE" />
            <rect x="23" y="53" width="14" height="14" rx="4" fill="#EDE9FE" />
            <rect x="43" y="53" width="12" height="14" rx="4" fill="#10B981" />
            <rect x="29" y="75" width="20" height="4.5" rx="2.25" fill="#C4B5FD" />
            <path
              d="M75 44C82 52 82 66 75 74"
              stroke="#FFFFFF"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M87 34C98 47 98 71 87 84"
              stroke="#DDD6FE"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <circle cx="96" cy="24" r="6" fill="#10B981" />
          </svg>
        </div>

        {/* Bloque de marca: CoDi® + soundbox */}
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F3FF] px-3 py-1 text-xs font-extrabold tracking-wide text-[#5F259F] ring-1 ring-[#EDE9FE]">
          <span>CoDi®</span>
          <span className="text-[#C4B5FD]">•</span>
          <span>Cobro Digital</span>
        </div>

        <h1 className="mt-3 text-3xl font-black tracking-tight text-[#111827]">
          soundbox
        </h1>

        <p className="mt-1.5 text-sm font-medium text-[#6B7280]">
          Cobros sin comisión con aviso de voz
        </p>

        {/* Barra de carga sutil */}
        <div className="mt-8 h-1 w-36 overflow-hidden rounded-full bg-[#F3F4F6]">
          <div className="h-full w-2/3 animate-pulse rounded-full bg-[#5F259F]" />
        </div>
      </div>

      <p className="max-w-[260px] text-center text-[11px] font-medium leading-relaxed text-[#9CA3AF]">
        CoDi® es marca registrada de Banco de México. Terminal compatible para
        comercios.
      </p>
    </div>
  );
}
