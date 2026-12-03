"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  MessageCircle,
  PiggyBank,
  RefreshCw,
  ShieldAlert,
  Users,
} from "lucide-react";
import { formatMxn } from "@/lib/spanish-amount";
import type { ChargeStatus, ShiftSummary } from "@/lib/types";

function friendlyStatus(status: ChargeStatus): {
  label: string;
  badgeClass: string;
} {
  if (status === "PAID") {
    return {
      label: "Pagado",
      badgeClass: "bg-[#ECFDF5] text-[#047857] ring-1 ring-[#6EE7B7]",
    };
  }
  if (status === "EXPIRED" || status === "FAILED") {
    return {
      label: "No pagado",
      badgeClass: "bg-[#FEF2F2] text-[#B91C1C] ring-1 ring-[#FECACA]",
    };
  }
  return {
    label: "En espera",
    badgeClass: "bg-[#FFFBEB] text-[#B45309] ring-1 ring-[#FCD34D]",
  };
}

export default function PanelDuenoPage() {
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

  const shareSummaryUrl = summary
    ? `https://wa.me/?text=${encodeURIComponent(
        `Resumen de ventas de hoy — Taquería El Paisa\n` +
          `Dinero recibido: ${formatMxn(summary.total_paid_mxn)}\n` +
          `Ventas pagadas: ${summary.paid_count}\n` +
          `Dinero extra ahorrado en comisiones: ${formatMxn(
            summary.saved_vs_terminal_mxn
          )}`
      )}`
    : "#";

  return (
    <div className="flex flex-col gap-4">
      <header className="bg-purple-header flex items-center justify-between px-4 py-4 text-white shadow-md">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-purple-100">
            Resumen del Negocio
          </p>
          <h1 className="text-xl font-black">Mis Ventas de Hoy</h1>
        </div>

        <button
          type="button"
          onClick={loadSummary}
          aria-label="Actualizar ventas"
          className="flex h-11 items-center gap-1.5 rounded-full bg-white/20 px-3.5 text-xs font-extrabold text-white active:scale-95"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          <span>Actualizar</span>
        </button>
      </header>

      <div className="flex flex-col gap-4 px-4">
        {/* Tarjeta principal con gradiente morado */}
        <section className="bg-purple-cta rounded-3xl p-5 text-white shadow-xl shadow-purple-700/20">
          <p className="text-sm font-bold text-purple-100">
            Dinero recibido hoy (0% comisión)
          </p>
          <p className="mt-1 text-5xl font-black tracking-tight">
            {summary ? formatMxn(summary.total_paid_mxn) : "$0"}
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-white/15 p-3 text-center">
            <div>
              <p className="text-xs font-semibold text-purple-100">Pagadas</p>
              <p className="text-xl font-black">{summary?.paid_count ?? 0}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-purple-100">En espera</p>
              <p className="text-xl font-black">
                {summary?.pending_count ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-purple-100">Promedio</p>
              <p className="text-xl font-black">
                {summary ? formatMxn(summary.average_ticket_mxn) : "$0"}
              </p>
            </div>
          </div>
        </section>

        {/* Tarjeta lavanda de ahorro real */}
        <section className="bg-lavender-pill flex items-center justify-between rounded-3xl border border-[#C4B5FD] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#5F259F] text-white">
              <PiggyBank className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-[#4C1D95]">
                Hoy ahorraste en comisiones
              </p>
              <p className="text-2xl font-black text-[#1F1235]">
                {summary ? formatMxn(summary.saved_vs_terminal_mxn) : "$0"}
              </p>
              <p className="text-[11px] font-semibold text-[#5E4B7B]">
                Todo el dinero entra directo a tu cuenta
              </p>
            </div>
          </div>
        </section>

        {/* Quién atendió */}
        <section className="rounded-3xl border border-[#DDD0FA] bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-sm font-black text-[#3B146B]">
            <Users className="h-5 w-5 text-[#7C3AED]" />
            <span>Ventas por persona</span>
          </div>
          <div className="space-y-2">
            {summary?.seller_breakdown.map((seller) => (
              <div
                key={seller.seller_name}
                className="flex items-center justify-between rounded-2xl bg-[#FAF8FF] px-3.5 py-3 ring-1 ring-[#EAE2FC]"
              >
                <div>
                  <p className="text-base font-extrabold text-[#1F1235]">
                    {seller.seller_name}
                  </p>
                  <p className="text-xs font-semibold text-[#5E4B7B]">
                    {seller.paid_count} cobro(s) recibido(s)
                  </p>
                </div>
                <p className="text-lg font-black text-[#5F259F]">
                  {formatMxn(seller.total_mxn)}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Lista clara de últimos cobros */}
        <section className="rounded-3xl border border-[#DDD0FA] bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-black text-[#3B146B]">
            Últimos cobros
          </h2>
          <div className="space-y-2.5">
            {summary?.charges.slice(0, 12).map((ch) => {
              const badge = friendlyStatus(ch.status);
              return (
                <div
                  key={ch.charge_id}
                  className="flex items-center justify-between rounded-2xl bg-[#FAF8FF] px-3.5 py-3 ring-1 ring-[#EAE2FC]"
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-2">
                      {ch.status === "PAID" ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-[#059669]" />
                      ) : ch.status === "EXPIRED" || ch.status === "FAILED" ? (
                        <ShieldAlert className="h-5 w-5 shrink-0 text-[#DC2626]" />
                      ) : (
                        <Clock className="h-5 w-5 shrink-0 text-[#D97706]" />
                      )}
                      <p className="truncate text-sm font-extrabold text-[#1F1235]">
                        {ch.concept}
                      </p>
                    </div>
                    <p className="mt-0.5 pl-7 text-xs font-medium text-[#5E4B7B]">
                      {ch.seller_name}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-black text-[#1F1235]">
                      {formatMxn(ch.amount)}
                    </p>
                    <span
                      className={`mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${badge.badgeClass}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <a
          href={shareSummaryUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-purple-cta tap-target flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-4 text-base font-black text-white shadow-lg active:scale-[0.98]"
        >
          <MessageCircle className="h-5 w-5" />
          <span>Mandar resumen por WhatsApp</span>
        </a>
      </div>
    </div>
  );
}
