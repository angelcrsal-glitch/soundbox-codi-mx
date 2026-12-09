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
import { VoiceAmountButton } from "@/components/caja/VoiceAmountButton";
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

const QUICK_AMOUNTS = [35, 50, 80, 100, 150, 200];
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

  const handleQuickAmount = (amount: number) => {
    navigator.vibrate?.(14);
    setErrorMsg(null);
    setRawAmount(String(amount));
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
    <div className="flex flex-col gap-3 px-4 pt-4">
      {/* Cabecera minimalista con logo discreto */}
      <header className="flex items-center justify-between py-1">
        <div>
          <div className="flex items-center gap-1.5">
            <BrandLogo size="xs" />
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#4F46E5]">
              {businessDisplayName}
            </p>
          </div>
          <h1 className="mt-0.5 text-xl font-black tracking-tight text-[#0F172A]">
            Cobrar · {sellerName}
          </h1>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1.5 text-xs font-extrabold text-[#047857]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
          <span>0% comisión</span>
        </span>
      </header>

      <div className="flex flex-col gap-3">
        {/* Aviso sencillo solo si falta señal o hay cobros pendientes de revisar */}
        {(offlineQueue.length > 0 || !isOnline) && (
          <div className="rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] p-3 text-sm text-[#92400E]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-extrabold">
                {isOnline ? (
                  <CloudOff className="h-5 w-5 shrink-0 text-[#D97706]" />
                ) : (
                  <WifiOff className="h-5 w-5 shrink-0 text-[#D97706]" />
                )}
                <span>
                  {!isOnline
                    ? "Sin internet ahorita: tus cobros se guardan aquí."
                    : `Tienes ${offlineQueue.length} cobro(s) pendiente(s) de revisar.`}
                </span>
              </div>
              {isOnline && offlineQueue.length > 0 && (
                <button
                  type="button"
                  disabled={syncingQueue}
                  onClick={handleSyncOffline}
                  className="flex shrink-0 items-center gap-1 rounded-xl bg-[#D97706] px-3 py-2 text-xs font-black text-white"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${syncingQueue ? "animate-spin" : ""}`}
                  />
                  <span>Revisar</span>
                </button>
              )}
            </div>
            {syncNotice && (
              <p className="mt-1 text-xs font-bold">{syncNotice}</p>
            )}
          </div>
        )}

        {/* Visor Blanco Minimalista */}
        <section className="card-clean rounded-3xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#64748B]">
              ¿Cuánto vas a cobrar?
            </span>
            {rawAmount !== "0" ? (
              <button
                type="button"
                onClick={() => setRawAmount("0")}
                className="inline-flex items-center gap-1 rounded-full bg-[#F2F4F7] px-3 py-1 text-xs font-bold text-[#334155] active:scale-95"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Limpiar</span>
              </button>
            ) : (
              <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-bold text-[#4F46E5]">
                CoDi®
              </span>
            )}
          </div>

          <div className="my-1.5 flex items-baseline justify-center gap-1">
            <span className="text-3xl font-black text-[#4F46E5]">$</span>
            <span className="text-6xl font-black tracking-tight text-[#0F172A]">
              {rawAmount}
            </span>
          </div>

          <p className="min-h-[22px] text-center text-sm font-bold capitalize text-[#4F46E5]">
            {numericAmount > 0
              ? amountToSpanishWords(numericAmount)
              : "Ingresa el monto"}
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <input
              type="text"
              value={concept}
              onChange={(e) => setConcept(e.target.value)}
              placeholder="Concepto (opcional)"
              className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-[#0F172A] focus:border-[#4F46E5] focus:bg-white focus:outline-none"
            />
            <select
              value={sellerName}
              onChange={(e) => setSellerName(e.target.value)}
              aria-label="Quién atiende"
              className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-[#0F172A] focus:border-[#4F46E5] focus:bg-white focus:outline-none"
            >
              {config.collaborators.map((collab) => (
                <option key={collab} value={collab}>
                  {collab}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Precios rápidos limpios (3x2) */}
        <section aria-label="Precios rápidos">
          <div className="grid grid-cols-3 gap-2">
            {QUICK_AMOUNTS.map((amt) => {
              const selected = numericAmount === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  onClick={() => handleQuickAmount(amt)}
                  className={`min-h-[44px] rounded-full text-sm font-extrabold transition-all active:scale-95 ${
                    selected
                      ? "bg-[#4F46E5] text-white shadow-sm shadow-indigo-700/20"
                      : "card-clean text-[#0F172A]"
                  }`}
                >
                  ${amt}
                </button>
              );
            })}
          </div>
        </section>

        {/* Dictado por voz en lavanda suave */}
        <VoiceAmountButton
          onAmountDetected={(amount) => {
            setRawAmount(String(amount));
            setErrorMsg(null);
          }}
        />

        {/* Teclado minimalista tipo calculadora */}
        <section aria-label="Números grandes">
          <div className="grid grid-cols-3 gap-2">
            {KEYPAD_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => handleKeyPress(key)}
                className="key-cashier card-clean flex items-center justify-center gap-1.5 rounded-2xl text-[#111827] transition active:scale-95 active:bg-[#F3F4F6]"
              >
                {key === "BORRAR" ? (
                  <>
                    <Delete className="h-5 w-5 text-[#DC2626]" />
                    <span className="text-sm font-bold text-[#DC2626]">
                      Borrar
                    </span>
                  </>
                ) : (
                  <span className="text-2xl font-bold">{key}</span>
                )}
              </button>
            ))}
          </div>
        </section>

        {errorMsg && (
          <p className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-center text-sm font-bold text-[#B91C1C]">
            {errorMsg}
          </p>
        )}

        {/* Botón principal COBRAR + opción WhatsApp */}
        <section className="space-y-2 pb-4 pt-1">
          <button
            type="button"
            disabled={creating}
            onClick={() => createCharge(false)}
            className="bg-brand-cta tap-target flex w-full items-center justify-center gap-2.5 rounded-full px-5 py-4 text-lg font-black text-white shadow-lg shadow-indigo-700/20 active:scale-[0.98] disabled:opacity-60"
          >
            <QrCode className="h-6 w-6" />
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
            className="card-clean tap-target flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-bold text-[#334155] active:bg-[#F8FAFC] disabled:opacity-60"
          >
            <MessageCircle className="h-4 w-4 text-[#4F46E5]" />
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
