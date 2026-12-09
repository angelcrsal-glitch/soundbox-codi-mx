"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  QrCode,
  ReceiptText,
  ShieldCheck,
  Volume2,
  X,
} from "lucide-react";
import { formatMxn } from "@/lib/spanish-amount";
import type { ShiftSummary } from "@/lib/types";

interface HomeApiResponse {
  hardware: {
    mqtt_configured: boolean;
    pey_live_configured: boolean;
  };
  summary: ShiftSummary;
}

export default function HomePage() {
  const [data, setData] = useState<HomeApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [showSafetyModal, setShowSafetyModal] = useState(false);

  useEffect(() => {
    fetch("/api/v1/hardware/test", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: HomeApiResponse | null) => {
        if (json) setData(json);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const summary = data?.summary;
  const recentCharges = (summary?.charges ?? []).slice(0, 4);
  const speakerReady = Boolean(data?.hardware.mqtt_configured);

  return (
    <div className="flex flex-col gap-6 px-4 pt-6 pb-8">
      {/* Cabecera minimalista estilo Clip */}
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#5F259F]">
            CoDi® · Cobro Digital
          </p>
          <h1 className="mt-1 text-[26px] font-black leading-tight tracking-tight text-[#111827]">
            Hola, {summary?.merchant_name || "Taquería El Paisa"}
          </h1>
        </div>

        <Link
          href="/hardware"
          aria-label="Estado de bocina"
          className="card-clean flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-[#374151] transition active:scale-95"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              speakerReady ? "bg-[#10B981]" : "bg-[#5F259F]"
            }`}
          />
          <Volume2 className="h-4 w-4 text-[#5F259F]" />
        </Link>
      </header>

      {/* Accesos rápidos */}
      <section aria-labelledby="accesos-title">
        <h2
          id="accesos-title"
          className="mb-3 text-sm font-bold text-[#374151]"
        >
          Accesos rápidos
        </h2>

        <div className="grid grid-cols-4 gap-2.5">
          <Link
            href="/caja"
            className="card-clean flex flex-col items-center gap-2 rounded-2xl px-2 py-3.5 text-center transition active:scale-95"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5F3FF] text-[#5F259F]">
              <QrCode className="h-5 w-5" />
            </div>
            <span className="text-[11px] font-bold leading-tight text-[#111827]">
              Cobrar QR
            </span>
          </Link>

          <Link
            href="/dueno"
            className="card-clean flex flex-col items-center gap-2 rounded-2xl px-2 py-3.5 text-center transition active:scale-95"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3F4F6] text-[#374151]">
              <ReceiptText className="h-5 w-5" />
            </div>
            <span className="text-[11px] font-bold leading-tight text-[#111827]">
              Ventas hoy
            </span>
          </Link>

          <Link
            href="/hardware"
            className="card-clean flex flex-col items-center gap-2 rounded-2xl px-2 py-3.5 text-center transition active:scale-95"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#059669]">
              <Volume2 className="h-5 w-5" />
            </div>
            <span className="text-[11px] font-bold leading-tight text-[#111827]">
              Mi bocina
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setShowSafetyModal(true)}
            className="card-clean flex flex-col items-center gap-2 rounded-2xl px-2 py-3.5 text-center transition active:scale-95"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3F4F6] text-[#374151]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <span className="text-[11px] font-bold leading-tight text-[#111827]">
              Seguridad
            </span>
          </button>
        </div>
      </section>

      {/* Resumen de hoy (dos columnas limpias estilo Clip) */}
      <section aria-labelledby="resumen-title">
        <h2 id="resumen-title" className="mb-3 text-sm font-bold text-[#374151]">
          Resumen de hoy
        </h2>

        <div className="card-clean grid grid-cols-2 divide-x divide-[#ECEEF2] rounded-2xl">
          <Link href="/dueno" className="p-4 transition active:bg-[#F9FAFB]">
            <p className="flex items-center gap-1 text-xs font-medium text-[#6B7280]">
              <span>Ventas de hoy</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </p>
            <p className="mt-2 text-2xl font-black tracking-tight text-[#111827]">
              {loading ? "—" : formatMxn(summary?.total_paid_mxn ?? 0)}
            </p>
            <p className="mt-1 text-xs font-semibold text-[#6B7280]">
              {loading
                ? "Actualizando..."
                : `${summary?.paid_count ?? 0} ${
                    summary?.paid_count === 1 ? "cobro" : "cobros"
                  }`}
            </p>
          </Link>

          <Link href="/dueno" className="p-4 transition active:bg-[#F9FAFB]">
            <p className="flex items-center gap-1 text-xs font-medium text-[#6B7280]">
              <span>Ahorro hoy</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </p>
            <p className="mt-2 text-2xl font-black tracking-tight text-[#059669]">
              {loading ? "—" : formatMxn(summary?.saved_vs_terminal_mxn ?? 0)}
            </p>
            <p className="mt-1 text-xs font-semibold text-[#6B7280]">
              0% comisión CoDi®
            </p>
          </Link>
        </div>
      </section>

      {/* Últimas ventas */}
      <section aria-labelledby="ultimas-title">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="ultimas-title" className="text-sm font-bold text-[#374151]">
            Últimas ventas
          </h2>
          {recentCharges.length > 0 && (
            <Link
              href="/dueno"
              className="text-xs font-bold text-[#5F259F] hover:underline"
            >
              Ver todas
            </Link>
          )}
        </div>

        <div className="card-clean rounded-2xl p-4">
          {loading ? (
            <div className="space-y-3 py-2">
              <div className="h-4 w-1/2 animate-pulse rounded bg-[#F3F4F6]" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-[#F3F4F6]" />
            </div>
          ) : recentCharges.length === 0 ? (
            <div className="flex flex-col items-center py-5 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#F5F3FF] text-[#5F259F]">
                <QrCode className="h-5 w-5" />
              </div>
              <p className="text-sm font-bold text-[#111827]">
                Aún no tienes movimientos hoy
              </p>
              <p className="mt-1 max-w-[240px] text-xs font-medium text-[#6B7280]">
                Genera un código QR y escucha la confirmación en tu bocina al
                instante.
              </p>
              <Link
                href="/caja"
                className="bg-purple-cta tap-target mt-4 flex w-full items-center justify-center rounded-full px-5 py-3 text-sm font-extrabold text-white shadow-sm active:scale-[0.98]"
              >
                Realiza tu primera venta
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[#F3F4F6]">
              {recentCharges.map((item) => {
                const isPaid = item.status === "PAID";
                const isPending = item.status === "PENDING";
                return (
                  <div
                    key={item.charge_id}
                    className="flex items-center justify-between py-3 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="truncate text-sm font-bold text-[#111827]">
                        {item.concept}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-[#6B7280]">
                        {item.seller_name} ·{" "}
                        {new Date(item.created_at).toLocaleTimeString("es-MX", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p
                        className={`text-sm font-black ${
                          isPaid ? "text-[#059669]" : "text-[#111827]"
                        }`}
                      >
                        {formatMxn(item.amount)}
                      </p>
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isPaid
                            ? "bg-[#ECFDF5] text-[#059669]"
                            : isPending
                              ? "bg-[#FFFBEB] text-[#B45309]"
                              : "bg-[#F3F4F6] text-[#6B7280]"
                        }`}
                      >
                        {isPaid
                          ? "Pagado"
                          : isPending
                            ? "Pendiente"
                            : "Expirado"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Modal limpio de seguridad antifraude */}
      {showSafetyModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#111827]">
                <ShieldCheck className="h-5 w-5 text-[#059669]" />
                <h3 className="text-base font-black">
                  Cobro seguro sin contracargos
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSafetyModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3F4F6] text-[#374151]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-sm font-medium leading-relaxed text-[#4B5563]">
              Entrega la mercancía únicamente cuando tu pantalla cambie a{" "}
              <span className="font-bold text-[#059669]">VERDE</span> y escuches
              el monto confirmado por voz en tu bocina.
            </p>
            <button
              type="button"
              onClick={() => setShowSafetyModal(false)}
              className="bg-purple-cta mt-4 w-full rounded-full py-3 text-sm font-extrabold text-white"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
