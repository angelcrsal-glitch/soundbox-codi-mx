"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CloudOff,
  Delete,
  MessageCircle,
  QrCode,
  RefreshCw,
  RotateCcw,
  WifiOff,
} from "lucide-react";
import { ChargeQrSheet } from "@/components/caja/ChargeQrSheet";
import { BrandLogo } from "@/components/mobile/BrandLogo";
import {
  getDisplayBusinessName,
  useMerchantConfig,
} from "@/lib/merchant-config";
import {
  enqueueOfflineCharge,
  getOfflineCharges,
  syncOfflineChargesWithServer,
} from "@/lib/offline-queue";
import { amountToSpanishWords, formatMxn } from "@/lib/spanish-amount";
import type { Charge, OfflineQueueItem } from "@/lib/types";

const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "BORRAR"];

export default function CajaRapidaPage() {
  const { config, hydrated } = useMerchantConfig();
  const [rawAmount, setRawAmount] = useState<string>("0");
  const [concept, setConcept] = useState<string>("");
  const [sellerName, setSellerName] = useState<string>("Caja principal");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (
      config.collaborators.length > 0 &&
      !config.collaborators.includes(sellerName)
    ) {
      setSellerName(config.collaborators[0]);
    }
  }, [config.collaborators, sellerName]);

  const businessDisplayName = hydrated
    ? getDisplayBusinessName(config)
    : "Mi Negocio";
  const [activeCharge, setActiveCharge] = useState<Charge | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>([]);
  const [syncingQueue, setSyncingQueue] = useState<boolean>(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const refreshQueue = useCallback(async () => {
    try {
      const items = await getOfflineCharges();
      setOfflineQueue(items);
    } catch {
      setOfflineQueue([]);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOnline(navigator.onLine);
    refreshQueue();

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [refreshQueue]);

  const numericAmount = Number.parseFloat(rawAmount) || 0;

  const handleKeyPress = (key: string) => {
    navigator.vibrate?.(12);
    setErrorMsg(null);

    if (key === "BORRAR") {
      setRawAmount((prev) => (prev.length <= 1 ? "0" : prev.slice(0, -1)));
      return;
    }

    if (key === ".") {
      setRawAmount((prev) => (prev.includes(".") ? prev : `${prev}.`));
      return;
    }

    setRawAmount((prev) => {
      if (prev === "0") return key;
      if (prev.includes(".")) {
        const [, decimals] = prev.split(".");
        if (decimals && decimals.length >= 2) return prev;
      }
      const next = `${prev}${key}`;
      if (Number.parseFloat(next) > 8000) return prev;
      return next;
    });
  };

  const handleSyncOffline = async () => {
    setSyncingQueue(true);
    setSyncNotice(null);
    try {
      const result = await syncOfflineChargesWithServer();
      await refreshQueue();
      setSyncNotice(
        result.synced > 0
          ? `Listo: se revisaron ${result.synced} cobro(s).`
          : "Cobros revisados."
      );
    } catch {
      setSyncNotice("Todavía no vuelve bien la señal. Intenta en un momento.");
    } finally {
      setSyncingQueue(false);
    }
  };

  const createCharge = async (openWhatsappAfter = false) => {
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setErrorMsg("Escribe primero cuánto vas a cobrar.");
      return;
    }

    setErrorMsg(null);
    navigator.vibrate?.(20);

    if (!isOnline) {
      const chargeId = `codi_off_${Date.now().toString(36)}`;
      const appOrigin =
        typeof window !== "undefined" ? window.location.origin : "";
      const paymentUrl = `${appOrigin}/pagar/${chargeId}`;
      const offlineItem: OfflineQueueItem = {
        charge_id: chargeId,
        amount: Math.round(numericAmount * 100) / 100,
        concept,
        seller_name: sellerName,
        qr_payload: paymentUrl,
        payment_url: paymentUrl,
        status: "PENDING_RECONCILIATION",
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
      };

      await enqueueOfflineCharge(offlineItem);
      await refreshQueue();
      setSyncNotice(
        `Sin internet ahorita: guardamos este cobro de ${formatMxn(
          offlineItem.amount
        )} para revisarlo en cuanto vuelva la señal.`
      );
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/v1/charges/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: numericAmount,
          concept: concept.trim() || "Cobro CoDi",
          seller_name: sellerName,
        }),
      });

      const data = (await res.json()) as { charge?: Charge; error?: string };
      if (!res.ok || !data.charge) {
        setErrorMsg(data.error || "No se pudo crear el cobro. Intenta de nuevo.");
        return;
      }

      if (openWhatsappAfter) {
        const msg = `Hola, aquí tienes tu enlace para pagar ${formatMxn(
          data.charge.amount
        )} sin comisiones: ${data.charge.payment_url}`;
        window.open(
          `https://wa.me/?text=${encodeURIComponent(msg)}`,
          "_blank",
          "noopener,noreferrer"
        );
      }

      setActiveCharge(data.charge);
    } catch {
      setErrorMsg("No hay buena conexión. Revisa tu Wi-Fi o datos móviles.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100dvh-6.25rem)] flex-col justify-between px-5 pt-4 pb-2">
      {/* Cabecera mínima (1 sola línea) */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <BrandLogo size="xs" />
          <span className="truncate text-xs font-bold text-[#64748B]">
            {businessDisplayName}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {rawAmount !== "0" && (
            <button
              type="button"
              onClick={() => setRawAmount("0")}
              aria-label="Limpiar monto"
              className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] px-2.5 py-1.5 text-xs font-bold text-[#4F46E5] transition active:scale-95"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Limpiar</span>
            </button>
          )}

          <select
            value={sellerName}
            onChange={(e) => setSellerName(e.target.value)}
            aria-label="Quién atiende"
            className="max-w-[140px] truncate rounded-full bg-[#F2F4F7] px-3 py-1.5 text-xs font-bold text-[#0F172A] focus:outline-none"
          >
            {config.collaborators.map((collab) => (
              <option key={collab} value={collab}>
                {collab}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Aviso compacto solo si falta señal o hay cobros pendientes */}
      {(offlineQueue.length > 0 || !isOnline) && (
        <div className="mt-2 rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold">
              {isOnline ? (
                <CloudOff className="h-4 w-4 shrink-0 text-[#D97706]" />
              ) : (
                <WifiOff className="h-4 w-4 shrink-0 text-[#D97706]" />
              )}
              <span>
                {!isOnline
                  ? "Sin internet: cobros guardados localmente."
                  : `${offlineQueue.length} cobro(s) pendiente(s) por revisar.`}
              </span>
            </div>
            {isOnline && offlineQueue.length > 0 && (
              <button
                type="button"
                disabled={syncingQueue}
                onClick={handleSyncOffline}
                className="flex shrink-0 items-center gap-1 rounded-full bg-[#D97706] px-2.5 py-1 text-[11px] font-extrabold text-white"
              >
                <RefreshCw
                  className={`h-3 w-3 ${syncingQueue ? "animate-spin" : ""}`}
                />
                <span>Revisar</span>
              </button>
            )}
          </div>
          {syncNotice && (
            <p className="mt-1 text-[11px] font-bold">{syncNotice}</p>
          )}
        </div>
      )}

      {/* Visor limpio centrado directo sobre el lienzo */}
      <section className="my-auto flex flex-col items-center py-4 text-center">
        <div className="flex items-baseline justify-center gap-1">
          <span className="text-4xl font-extrabold text-[#4F46E5]">$</span>
          <span className="text-7xl font-black tracking-tight text-[#0F172A]">
            {rawAmount}
          </span>
        </div>

        <p
          className={`mt-1.5 min-h-[20px] text-xs font-semibold ${
            numericAmount > 0 ? "capitalize text-[#4F46E5]" : "text-[#94A3B8]"
          }`}
        >
          {numericAmount > 0
            ? amountToSpanishWords(numericAmount)
            : "CoDi® · 0% comisión"}
        </p>

        <input
          type="text"
          value={concept}
          onChange={(e) => setConcept(e.target.value)}
          placeholder="Agregar concepto (opcional)"
          aria-label="Concepto del cobro"
          className="mt-4 w-full max-w-[260px] rounded-full bg-[#F2F4F7]/80 px-4 py-2 text-center text-xs font-semibold text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-[#EEF2FF]/70 focus:outline-none"
        />
      </section>

      {/* Teclado numérico plano + botones de acción */}
      <div className="space-y-3">
        <section aria-label="Teclado numérico">
          <div className="grid grid-cols-3 gap-x-4 gap-y-2">
            {KEYPAD_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => handleKeyPress(key)}
                aria-label={key === "BORRAR" ? "Borrar" : key}
                className="flex h-14 items-center justify-center rounded-2xl text-3xl font-semibold text-[#0F172A] transition select-none active:scale-95 active:bg-[#EEF2FF]"
              >
                {key === "BORRAR" ? (
                  <Delete className="h-6 w-6 text-[#64748B]" />
                ) : (
                  <span>{key}</span>
                )}
              </button>
            ))}
          </div>
        </section>

        {errorMsg && (
          <p className="rounded-2xl bg-[#FEF2F2] px-4 py-2 text-center text-xs font-bold text-[#DC2626]">
            {errorMsg}
          </p>
        )}

        <section className="space-y-1">
          <button
            type="button"
            disabled={creating}
            onClick={() => createCharge(false)}
            className="bg-brand-cta tap-target flex w-full items-center justify-center gap-2 rounded-full py-4 text-base font-extrabold text-white shadow-lg shadow-indigo-600/20 transition active:scale-[0.98] disabled:opacity-50"
          >
            <QrCode className="h-5 w-5" />
            <span>
              {creating
                ? "Generando QR..."
                : `COBRAR ${numericAmount > 0 ? formatMxn(numericAmount) : ""}`}
            </span>
          </button>

          <button
            type="button"
            disabled={creating}
            onClick={() => createCharge(true)}
            className="flex w-full items-center justify-center gap-1.5 py-2 text-xs font-bold text-[#4F46E5] transition active:opacity-70 disabled:opacity-50"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Enviar cobro por WhatsApp</span>
          </button>
        </section>
      </div>

      {activeCharge && (
        <ChargeQrSheet
          charge={activeCharge}
          onClose={() => setActiveCharge(null)}
          onChargeUpdated={(updated) => setActiveCharge(updated)}
        />
      )}
    </div>
  );
}
