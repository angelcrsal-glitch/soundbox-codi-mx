"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { BrandLogo } from "@/components/mobile/BrandLogo";
import { Icon3D } from "@/components/mobile/Icon3D";
import { PinGate } from "@/components/mobile/PinGate";
import {
  getDisplayBusinessName,
  useMerchantConfig,
} from "@/lib/merchant-config";
import { formatMxn } from "@/lib/spanish-amount";
import { buildReceiptWhatsAppUrl } from "@/lib/whatsapp-share";
import type { ChargeStatus, ShiftSummary } from "@/lib/types";

function friendlyStatus(status: ChargeStatus): {
  label: string;
  badgeClass: string;
} {
  if (status === "PAID") {
    return {
      label: "Pagado",
      badgeClass: "bg-[#ECFDF5] text-[#047857]",
    };
  }
  if (status === "EXPIRED" || status === "FAILED") {
    return {
      label: "No pagado",
      badgeClass: "bg-[#FEF2F2] text-[#DC2626]",
    };
  }
  return {
    label: "En espera",
    badgeClass: "bg-[#FFFBEB] text-[#B45309]",
  };
}

export default function PanelDuenoPage() {
  const { config, hydrated } = useMerchantConfig();
  const [summary, setSummary] = useState<ShiftSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/hardware/test", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { summary?: ShiftSummary };
      if (data.summary) {
        setSummary(data.summary);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
    const id = setInterval(loadSummary, 6000);
    return () => clearInterval(id);
  }, [loadSummary]);

  const businessDisplayName = hydrated
    ? getDisplayBusinessName(config)
    : "Mi Negocio";

  const shareSummaryUrl = summary
    ? `https://wa.me/?text=${encodeURIComponent(
        `Resumen de ventas de hoy — ${businessDisplayName}\n` +
          `Dinero recibido: ${formatMxn(summary.total_paid_mxn)}\n` +
          `Ventas pagadas: ${summary.paid_count}\n` +
          `Ahorro en comisiones: ${formatMxn(summary.saved_vs_terminal_mxn)}`
      )}`
    : "#";

  return (
    <PinGate title="Actividad protegida">
    <div className="flex flex-col gap-5 px-4 pt-6 pb-8">
      {/* Cabecera minimalista con logo discreto */}
      <header className="flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5">
            <BrandLogo size="xs" />
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#4F46E5]">
              {businessDisplayName}
            </p>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-[#0F172A]">
            Actividad
          </h1>
        </div>

        <button
          type="button"
          onClick={loadSummary}
          aria-label="Actualizar ventas"
          className="card-clean flex h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold text-[#334155] transition active:scale-95"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Actualizar</span>
        </button>
      </header>

      {/* Tarjeta principal blanca */}
      <section className="card-clean rounded-3xl p-5">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold text-[#64748B]">
            Dinero recibido hoy
          </p>
          <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-extrabold text-[#047857]">
            0% comisión CoDi®
          </span>
        </div>

        <p className="mt-2 text-4xl font-black tracking-tight text-[#0F172A]">
          {summary ? formatMxn(summary.total_paid_mxn) : "$0"}
        </p>

        <div className="mt-4 grid grid-cols-3 divide-x divide-[#EAECF0] rounded-2xl bg-[#F8FAFC] py-3 text-center">
          <div>
            <p className="text-[11px] font-semibold text-[#64748B]">Pagadas</p>
            <p className="mt-0.5 text-lg font-black text-[#0F172A]">
              {summary?.paid_count ?? 0}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[#64748B]">
              En espera
            </p>
            <p className="mt-0.5 text-lg font-black text-[#0F172A]">
              {summary?.pending_count ?? 0}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[#64748B]">Promedio</p>
            <p className="mt-0.5 text-lg font-black text-[#0F172A]">
              {summary ? formatMxn(summary.average_ticket_mxn) : "$0"}
            </p>
          </div>
        </div>
      </section>

      {/* Tarjeta de ahorro */}
      <section className="card-clean flex items-center gap-3.5 rounded-2xl p-4">
        <div className="icon-3d-well flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
          <Icon3D name="savings" size={28} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[#64748B]">
            Ahorro estimado vs terminal bancaria
          </p>
          <p className="text-xl font-black text-[#10B981]">
            {summary ? formatMxn(summary.saved_vs_terminal_mxn) : "$0"}
          </p>
        </div>
      </section>

      {/* Ventas por persona */}
      <section className="card-clean rounded-2xl p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#0F172A]">
          <Icon3D name="team" size={20} />
          <span>Ventas por persona</span>
        </div>

        <div className="divide-y divide-[#F2F4F7]">
          {summary?.seller_breakdown && summary.seller_breakdown.length > 0 ? (
            summary.seller_breakdown.map((seller) => (
              <div
                key={seller.seller_name}
                className="flex items-center justify-between py-2.5 first:pt-1 last:pb-1"
              >
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">
                    {seller.seller_name}
                  </p>
                  <p className="text-xs font-medium text-[#64748B]">
                    {seller.paid_count}{" "}
                    {seller.paid_count === 1 ? "cobro" : "cobros"}
                  </p>
                </div>
                <p className="text-base font-black text-[#0F172A]">
                  {formatMxn(seller.total_mxn)}
                </p>
              </div>
            ))
          ) : (
            <p className="py-2 text-xs font-medium text-[#64748B]">
              Sin ventas registradas todavía hoy.
            </p>
          )}
        </div>
      </section>

      {/* Lista de últimos cobros */}
      <section className="card-clean rounded-2xl p-4">
        <h2 className="mb-3 text-sm font-bold text-[#0F172A]">
          Últimos movimientos
        </h2>

        <div className="divide-y divide-[#F2F4F7]">
          {summary?.charges && summary.charges.length > 0 ? (
            summary.charges.slice(0, 12).map((ch) => {
              const badge = friendlyStatus(ch.status);
              return (
                <div
                  key={ch.charge_id}
                  className="flex items-center justify-between py-3 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center gap-2">
                      {ch.status === "PAID" ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
                      ) : ch.status === "EXPIRED" || ch.status === "FAILED" ? (
                        <ShieldAlert className="h-4 w-4 shrink-0 text-[#EF4444]" />
                      ) : (
                        <Clock className="h-4 w-4 shrink-0 text-[#F59E0B]" />
                      )}
                      <p className="truncate text-sm font-bold text-[#0F172A]">
                        {ch.concept}
                      </p>
                    </div>
                    <p className="mt-0.5 pl-6 text-xs font-medium text-[#64748B]">
                      {ch.seller_name} ·{" "}
                      {new Date(ch.created_at).toLocaleTimeString("es-MX", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-black text-[#0F172A]">
                      {formatMxn(ch.amount)}
                    </p>
                    <div className="mt-0.5 flex items-center justify-end gap-1.5">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.badgeClass}`}
                      >
                        {badge.label}
                      </span>
                      {ch.status === "PAID" && (
                        <a
                          href={buildReceiptWhatsAppUrl(
                            ch,
                            businessDisplayName
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Reenviar comprobante de ${formatMxn(ch.amount)} por WhatsApp`}
                          className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-bold text-[#4F46E5] transition active:scale-95"
                        >
                          <MessageCircle className="h-3 w-3" />
                          <span>Comprobante</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <p className="py-2 text-xs font-medium text-[#64748B]">
              Tus cobros aparecerán aquí conforme se confirmen.
            </p>
          )}
        </div>
      </section>

      <a
        href={shareSummaryUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="bg-brand-cta tap-target flex w-full items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-extrabold text-white shadow-md shadow-indigo-700/15 active:scale-[0.98]"
      >
        <MessageCircle className="h-4 w-4" />
        <span>Mandar resumen por WhatsApp</span>
      </a>
    </div>
    </PinGate>
  );
}
