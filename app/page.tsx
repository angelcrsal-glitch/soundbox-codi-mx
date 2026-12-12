"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { BrandLogo } from "@/components/mobile/BrandLogo";
import { Icon3D } from "@/components/mobile/Icon3D";
import {
  getDisplayBusinessName,
  useMerchantConfig,
} from "@/lib/merchant-config";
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
  const { config, hydrated } = useMerchantConfig();
  const [data, setData] = useState<HomeApiResponse | null>(null);
  const [loading, setLoading] = useState(true);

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
  const soundboxConnected =
    hydrated && speakerReady && config.devices.length > 0;
  const businessDisplayName = hydrated
    ? getDisplayBusinessName(config)
    : "Mi Negocio";
  const needsSetup = hydrated && config.businessName.trim().length === 0;

  return (
    <div className="flex flex-col gap-6 px-4 pt-6 pb-8">
      {/* Cabecera minimalista con logo discreto en miniatura con capa glass */}
      <header className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BrandLogo size="sm" />
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#4F46E5]">
              Klin Soundbox · Pagos con CoDi®
            </span>
          </div>
          <h1 className="mt-1.5 text-[26px] font-black leading-tight tracking-tight text-[#0F172A]">
            Hola, {businessDisplayName}
          </h1>
          {needsSetup && (
            <Link
              href="/configuracion"
              className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[#4F46E5] hover:underline"
            >
              <span>Personalizar negocio</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        <Link
          href="/hardware"
          aria-label="Conectar Soundbox"
          className="card-clean flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold text-[#0F172A] transition active:scale-95"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              speakerReady ? "bg-[#10B981]" : "bg-[#94A3B8]"
            }`}
          />
          <Icon3D name="soundbox" size={20} />
          <span>{soundboxConnected ? "Conectado" : "Conectar"}</span>
        </Link>
      </header>

      {/* Accesos rápidos con íconos 3D */}
      <section aria-labelledby="accesos-title">
        <h2
          id="accesos-title"
          className="mb-3 text-sm font-bold text-[#334155]"
        >
          Accesos rápidos
        </h2>

        <div className="grid grid-cols-4 gap-2.5">
          <Link
            href="/caja"
            className="card-clean flex flex-col items-center gap-2 rounded-2xl px-2 py-3.5 text-center transition active:scale-95"
          >
            <div className="icon-3d-well flex h-11 w-11 items-center justify-center rounded-2xl">
              <Icon3D name="qr" size={28} />
            </div>
            <span className="text-[11px] font-bold leading-tight text-[#0F172A]">
              Cobrar QR
            </span>
          </Link>

          <Link
            href="/dueno"
            className="card-clean flex flex-col items-center gap-2 rounded-2xl px-2 py-3.5 text-center transition active:scale-95"
          >
            <div className="icon-3d-well flex h-11 w-11 items-center justify-center rounded-2xl">
              <Icon3D name="activity" size={28} />
            </div>
            <span className="text-[11px] font-bold leading-tight text-[#0F172A]">
              Actividad
            </span>
          </Link>

          <Link
            href="/hardware"
            className="card-clean flex flex-col items-center gap-2 rounded-2xl px-2 py-3.5 text-center transition active:scale-95"
          >
            <div className="icon-3d-well flex h-11 w-11 items-center justify-center rounded-2xl">
              <Icon3D name="soundbox" size={28} />
            </div>
            <span className="text-[11px] font-bold leading-tight text-[#0F172A]">
              Soundbox
            </span>
          </Link>

          <Link
            href="/configuracion"
            className="card-clean flex flex-col items-center gap-2 rounded-2xl px-2 py-3.5 text-center transition active:scale-95"
          >
            <div className="icon-3d-well flex h-11 w-11 items-center justify-center rounded-2xl">
              <Icon3D name="settings" size={28} />
            </div>
            <span className="text-[11px] font-bold leading-tight text-[#0F172A]">
              Ajustes
            </span>
          </Link>
        </div>
      </section>

      {/* Resumen de hoy (dos columnas limpias) */}
      <section aria-labelledby="resumen-title">
        <h2
          id="resumen-title"
          className="mb-3 text-sm font-bold text-[#334155]"
        >
          Resumen de hoy
        </h2>

        <div className="card-clean grid grid-cols-2 divide-x divide-[#EAECF0] rounded-2xl">
          <Link href="/dueno" className="p-4 transition active:bg-[#F8FAFC]">
            <p className="flex items-center gap-1 text-xs font-medium text-[#64748B]">
              <span>Ventas de hoy</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </p>
            <p className="mt-2 text-2xl font-black tracking-tight text-[#0F172A]">
              {loading ? "—" : formatMxn(summary?.total_paid_mxn ?? 0)}
            </p>
            <p className="mt-1 text-xs font-semibold text-[#64748B]">
              {loading
                ? "Actualizando..."
                : `${summary?.paid_count ?? 0} ${
                    summary?.paid_count === 1 ? "cobro" : "cobros"
                  }`}
            </p>
          </Link>

          <Link href="/dueno" className="p-4 transition active:bg-[#F8FAFC]">
            <p className="flex items-center gap-1 text-xs font-medium text-[#64748B]">
              <span>Ahorro hoy</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </p>
            <p className="mt-2 text-2xl font-black tracking-tight text-[#10B981]">
              {loading ? "—" : formatMxn(summary?.saved_vs_terminal_mxn ?? 0)}
            </p>
            <p className="mt-1 text-xs font-semibold text-[#64748B]">
              0% comisión CoDi®
            </p>
          </Link>
        </div>
      </section>

      {/* Últimas ventas reales */}
      <section aria-labelledby="ultimas-title">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="ultimas-title" className="text-sm font-bold text-[#334155]">
            Últimas ventas
          </h2>
          {recentCharges.length > 0 && (
            <Link
              href="/dueno"
              className="text-xs font-bold text-[#4F46E5] hover:underline"
            >
              Ver todas
            </Link>
          )}
        </div>

        <div className="card-clean rounded-2xl p-4">
          {loading ? (
            <div className="space-y-3 py-2">
              <div className="h-4 w-1/2 animate-pulse rounded bg-[#F2F4F7]" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-[#F2F4F7]" />
            </div>
          ) : recentCharges.length === 0 ? (
            <div className="flex flex-col items-center py-5 text-center">
              <div className="icon-3d-well mb-3 flex h-12 w-12 items-center justify-center rounded-2xl">
                <Icon3D name="qr" size={28} />
              </div>
              <p className="text-sm font-bold text-[#0F172A]">
                Aún no tienes cobros registrados hoy
              </p>
              <p className="mt-1 max-w-[240px] text-xs font-medium text-[#64748B]">
                Genera un código QR y escucha la confirmación en tu bocina al
                instante.
              </p>
              <Link
                href="/caja"
                className="bg-brand-cta tap-target mt-4 flex w-full items-center justify-center rounded-full px-5 py-3 text-sm font-extrabold text-white shadow-sm active:scale-[0.98]"
              >
                Realiza tu primera venta
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[#F2F4F7]">
              {recentCharges.map((item) => {
                const isPaid = item.status === "PAID";
                const isPending = item.status === "PENDING";
                return (
                  <div
                    key={item.charge_id}
                    className="flex items-center justify-between py-3 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="truncate text-sm font-bold text-[#0F172A]">
                        {item.concept}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-[#64748B]">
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
                          isPaid ? "text-[#10B981]" : "text-[#0F172A]"
                        }`}
                      >
                        {formatMxn(item.amount)}
                      </p>
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isPaid
                            ? "bg-[#ECFDF5] text-[#047857]"
                            : isPending
                              ? "bg-[#FFFBEB] text-[#B45309]"
                              : "bg-[#F2F4F7] text-[#64748B]"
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

      <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#94A3B8]">
        <Icon3D name="shield" size={16} />
        <span>Confirmación por voz y pantalla verde antifraude</span>
      </div>
    </div>
  );
}
