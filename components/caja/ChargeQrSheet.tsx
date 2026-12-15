"use client";

import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  CheckCircle2,
  Clock,
  MessageCircle,
  QrCode,
  RefreshCw,
  Send,
  ShieldAlert,
  Smartphone,
  Volume2,
  X,
} from "lucide-react";
import { announcePaymentOnPhone } from "@/lib/browser-soundbox";
import {
  getDisplayBusinessName,
  useMerchantConfig,
} from "@/lib/merchant-config";
import { amountToSpanishWords, formatMxn } from "@/lib/spanish-amount";
import { getBrowserSupabase } from "@/lib/supabase";
import {
  buildPaymentLinkWhatsAppUrl,
  buildReceiptWhatsAppUrl,
} from "@/lib/whatsapp-share";
import type { Charge } from "@/lib/types";

interface ChargeQrSheetProps {
  charge: Charge;
  onClose: () => void;
  onChargeUpdated: (updated: Charge) => void;
}

export function ChargeQrSheet({
  charge: initialCharge,
  onClose,
  onChargeUpdated,
}: ChargeQrSheetProps) {
  const { config, hydrated } = useMerchantConfig();
  const [charge, setCharge] = useState<Charge>(initialCharge);
  const [qrSvg, setQrSvg] = useState<string>("");
  const [payMethod, setPayMethod] = useState<"qr" | "phone">("qr");
  const [clientPhone, setClientPhone] = useState<string>("");
  const [pushSending, setPushSending] = useState(false);
  const [pushSentTo, setPushSentTo] = useState<string | null>(null);
  const [pushError, setPushError] = useState<string | null>(null);
  const [reconciling, setReconciling] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(900);
  const [announcedLocally, setAnnouncedLocally] = useState(false);

  const businessDisplayName = hydrated
    ? getDisplayBusinessName(config)
    : "Klin Soundbox";

  const handleStatusTransition = useCallback(
    (next: Charge) => {
      setCharge(next);
      onChargeUpdated(next);
      if (next.status === "PAID" && !announcedLocally) {
        setAnnouncedLocally(true);
        navigator.vibrate?.([90, 50, 140]);
        announcePaymentOnPhone(next.amount);
      }
    },
    [announcedLocally, onChargeUpdated]
  );

  useEffect(() => {
    QRCode.toString(charge.qr_payload, {
      type: "svg",
      width: 240,
      margin: 3,
      errorCorrectionLevel: "M",
      color: { dark: "#0F172A", light: "#FFFFFF" },
    })
      .then(setQrSvg)
      .catch(() => setQrSvg(""));
  }, [charge.qr_payload]);

  useEffect(() => {
    const updateTimer = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(charge.expires_at).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };
    updateTimer();
    const id = setInterval(updateTimer, 1000);
    return () => clearInterval(id);
  }, [charge.expires_at]);

  useEffect(() => {
    if (charge.status === "PAID" || charge.status === "EXPIRED") {
      return;
    }

    const supabase = getBrowserSupabase();
    let channelCleanup: (() => void) | null = null;

    if (supabase) {
      const channel = supabase
        .channel(`charge-${charge.charge_id}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "charges",
            filter: `charge_id=eq.${charge.charge_id}`,
          },
          (payload) => {
            const row = payload.new as Charge;
            if (row?.status) {
              handleStatusTransition({
                ...charge,
                ...row,
                amount: Number(row.amount),
              });
            }
          }
        )
        .subscribe();

      channelCleanup = () => {
        supabase.removeChannel(channel);
      };
    }

    let pollTick = 0;
    const pollId = setInterval(async () => {
      pollTick += 1;
      try {
        if (charge.mode === "live" && pollTick % 2 === 0) {
          const recRes = await fetch("/api/v1/reconcile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ charge_id: charge.charge_id }),
          });
          if (recRes.ok) {
            const recData = (await recRes.json()) as { reconciled?: Charge[] };
            const next = recData.reconciled?.[0];
            if (next && next.status !== charge.status) {
              handleStatusTransition(next);
              return;
            }
          }
        }

        const res = await fetch(
          `/api/v1/charges/create?charge_id=${encodeURIComponent(
            charge.charge_id
          )}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { charge?: Charge };
        if (data.charge && data.charge.status !== charge.status) {
          handleStatusTransition(data.charge);
        }
      } catch {
        // Red inestable: mantener vista actual
      }
    }, 2500);

    return () => {
      clearInterval(pollId);
      channelCleanup?.();
    };
  }, [charge, handleStatusTransition]);

  const sendPushToClientPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = clientPhone.replace(/\D/g, "");
    if (!/^[0-9]{10}$/.test(digits)) {
      setPushError("Ingresa un número celular válido de 10 dígitos.");
      return;
    }

    setPushError(null);
    setPushSending(true);
    try {
      const res = await fetch("/api/v1/charges/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          charge_id: charge.charge_id,
          phoneNumber: digits,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        already_paid?: boolean;
        charge?: Charge;
        error?: string;
      };
      if (!res.ok) {
        setPushError(
          data.error || "No se pudo enviar el cobro al celular. Intenta con QR."
        );
        return;
      }
      if (data.already_paid && data.charge) {
        handleStatusTransition(data.charge);
        return;
      }
      setPushSentTo(digits);
    } catch {
      setPushError("Error de conexión al enviar notificación CoDi®.");
    } finally {
      setPushSending(false);
    }
  };

  const verifyBankPaymentNow = async () => {
    setReconciling(true);
    try {
      const res = await fetch("/api/v1/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ charge_id: charge.charge_id }),
      });
      if (res.ok) {
        const data = (await res.json()) as { reconciled?: Charge[] };
        const next = data.reconciled?.[0];
        if (next && next.status !== charge.status) {
          handleStatusTransition(next);
        }
      }
    } finally {
      setReconciling(false);
    }
  };

  const paymentWhatsappUrl = buildPaymentLinkWhatsAppUrl(
    charge,
    businessDisplayName
  );
  const receiptWhatsappUrl = buildReceiptWhatsAppUrl(
    charge,
    businessDisplayName
  );

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  // ESTADO 1: PANTALLA VERDE INEQUÍVOCA — EL DINERO YA ENTRÓ
  if (charge.status === "PAID") {
    return (
      <div className="fixed inset-0 z-50 mx-auto flex max-w-md flex-col justify-between bg-[#059669] p-6 text-white">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-white/20 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider">
            Pago Confirmado • Sin Comisiones
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-white/20"
          >
            <X className="h-7 w-7" />
          </button>
        </div>

        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-28 w-28 items-center justify-center rounded-full bg-white text-[#059669] shadow-2xl">
            <CheckCircle2 className="h-20 w-20" strokeWidth={2.5} />
          </div>
          <p className="text-2xl font-black uppercase tracking-wide">
            ¡SÍ PAGÓ!
          </p>
          <p className="mt-1 text-6xl font-black tracking-tight">
            {formatMxn(charge.amount)}
          </p>
          <p className="mt-1 text-lg font-bold capitalize text-emerald-100">
            {amountToSpanishWords(charge.amount)}
          </p>

          <button
            type="button"
            onClick={() => announcePaymentOnPhone(charge.amount)}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/20 px-5 py-3 text-base font-extrabold text-white active:scale-95"
          >
            <Volume2 className="h-5 w-5" />
            <span>Volver a escuchar aviso</span>
          </button>
        </div>

        <div className="space-y-3 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <a
            href={receiptWhatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-950/35 px-5 py-4 text-base font-extrabold text-white"
          >
            <MessageCircle className="h-5 w-5" />
            <span>Mandar comprobante por WhatsApp</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="tap-target w-full rounded-2xl bg-white px-5 py-4 text-xl font-black text-[#047857] shadow-lg active:scale-[0.98]"
          >
            Listo, cobrar a otro cliente
          </button>
        </div>
      </div>
    );
  }

  // ESTADO 2: PANTALLA ROJA CLARA — NO ENTREGAR
  if (charge.status === "EXPIRED" || charge.status === "FAILED") {
    return (
      <div className="fixed inset-0 z-50 mx-auto flex max-w-md flex-col justify-between bg-[#FEF2F2] text-[#1F1235]">
        <div className="flex items-center justify-between bg-[#DC2626] px-5 py-4 text-white">
          <span className="text-base font-black uppercase">Aviso Importante</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="flex flex-col items-center px-6 text-center">
          <div className="mb-5 flex h-24 w-24 items-center justify-center rounded-full bg-[#DC2626] text-white shadow-xl">
            <ShieldAlert className="h-14 w-14" />
          </div>
          <p className="text-3xl font-black uppercase text-[#B91C1C]">
            NO SE PAGÓ
          </p>
          <p className="mt-1 text-5xl font-black text-[#1F1235]">
            {formatMxn(charge.amount)}
          </p>
          <div className="mt-5 rounded-3xl border-2 border-[#FECACA] bg-white p-5 shadow-sm">
            <p className="text-lg font-black text-[#B91C1C]">
              No entregues el pedido todavía.
            </p>
            <p className="mt-1 text-sm font-medium text-[#5E4B7B]">
              El tiempo se terminó o el pago fue cancelado. Genera un nuevo
              cuadro para cobrar de nuevo.
            </p>
          </div>
        </div>

        <div className="p-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="bg-purple-cta tap-target w-full rounded-2xl px-5 py-4 text-xl font-black text-white shadow-lg"
          >
            Volver a Intentar
          </button>
        </div>
      </div>
    );
  }

  // ESTADO 3: CUADRO DE COBRO MINIMALISTA EN MOSTRADOR
  return (
    <div className="bg-clip-canvas fixed inset-0 z-50 mx-auto flex max-w-md flex-col justify-between overflow-y-auto text-[#0F172A]">
      <header className="flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3 py-1.5 text-xs font-extrabold text-[#4F46E5]">
          <Clock className="h-3.5 w-3.5" />
          <span>Expira en {mm}:{ss}</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#334155] shadow-xs ring-1 ring-[#E2E8F0] transition active:scale-95"
        >
          <X className="h-5 w-5" />
        </button>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center px-5 py-2 text-center">
        <div className="card-clean w-full rounded-[28px] bg-white px-6 py-6 shadow-sm">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#64748B]">
            {charge.concept} · 0% comisión
          </p>
          <p className="mt-1.5 text-5xl font-black tracking-tight text-[#0F172A]">
            {formatMxn(charge.amount)}
          </p>
          <p className="mt-1 text-xs font-semibold capitalize text-[#4F46E5]">
            {amountToSpanishWords(charge.amount)}
          </p>

          {/* Selector minimalista QR | Celular sin saturar la pantalla */}
          <div
            role="tablist"
            aria-label="Método de cobro CoDi"
            className="mx-auto mt-4 grid max-w-[236px] grid-cols-2 rounded-full bg-[#F1F5F9] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={payMethod === "qr"}
              onClick={() => {
                setPayMethod("qr");
                setPushError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-extrabold transition ${
                payMethod === "qr"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-[#64748B]"
              }`}
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>Código QR</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={payMethod === "phone"}
              onClick={() => {
                setPayMethod("phone");
                setPushError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-extrabold transition ${
                payMethod === "phone"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-[#64748B]"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Celular</span>
            </button>
          </div>

          {payMethod === "qr" ? (
            <>
              {/* QR centrado con ajuste exacto sin desbordes */}
              <div className="mx-auto mt-4 flex h-[232px] w-[232px] items-center justify-center rounded-2xl border border-[#EAECF0] bg-white p-3">
                {qrSvg ? (
                  <div
                    className="h-full w-full [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                ) : (
                  <div className="text-sm font-semibold text-[#94A3B8]">
                    Generando código...
                  </div>
                )}
              </div>

              {/* Única línea consolidada: instrucción + confirmación por voz */}
              <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#F8FAFC] px-3.5 py-1.5 text-xs font-bold text-[#334155] ring-1 ring-[#E2E8F0]">
                <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#10B981]" />
                <span>Escanea con CoDi® en tu banco · Espera la voz</span>
              </div>
            </>
          ) : (
            <form
              onSubmit={sendPushToClientPhone}
              className="mx-auto mt-4 flex min-h-[268px] flex-col justify-center text-left"
            >
              <label className="block text-xs font-bold text-[#475569]">
                Celular del cliente (10 dígitos)
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  placeholder="55 1234 5678"
                  value={clientPhone}
                  onChange={(e) => {
                    setClientPhone(e.target.value.replace(/\D/g, ""));
                    if (pushError) setPushError(null);
                  }}
                  className="mt-2 w-full rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3.5 text-center text-xl font-black tracking-widest text-[#0F172A] outline-none transition focus:border-[#4F46E5] focus:bg-white"
                />
              </label>

              <button
                type="submit"
                disabled={pushSending || clientPhone.length < 10}
                className="bg-brand-cta tap-target mt-3 flex w-full items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-extrabold text-white shadow-sm transition active:scale-[0.98] disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
                <span>
                  {pushSending
                    ? "Enviando cobro..."
                    : pushSentTo
                      ? "Reenviar cobro al banco"
                      : "Enviar cobro al banco"}
                </span>
              </button>

              {pushSentTo && (
                <div className="mt-3 rounded-2xl bg-[#ECFDF5] px-3.5 py-2.5 text-center text-xs font-bold text-[#047857] ring-1 ring-[#A7F3D0]">
                  Notificación CoDi® enviada al {pushSentTo}. Espera la confirmación por voz.
                </div>
              )}

              {pushError && (
                <div className="mt-3 rounded-2xl bg-[#FEF2F2] px-3.5 py-2.5 text-center text-xs font-bold text-[#DC2626] ring-1 ring-[#FECACA]">
                  {pushError}
                </div>
              )}

              {!pushSentTo && !pushError && (
                <p className="mt-3 text-center text-xs font-medium text-[#64748B]">
                  Llega directo a la app bancaria del cliente para autorizar con CoDi®.
                </p>
              )}
            </form>
          )}
        </div>
      </div>

      <div className="space-y-2 px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <a
          href={paymentWhatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-brand-cta tap-target flex w-full items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-extrabold text-white shadow-md shadow-indigo-600/20 transition active:scale-[0.98]"
        >
          <MessageCircle className="h-4 w-4" />
          <span>Enviar cobro por WhatsApp</span>
        </a>

        {charge.mode === "live" && (
          <button
            type="button"
            disabled={reconciling}
            onClick={verifyBankPaymentNow}
            className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-[#64748B] transition active:opacity-70 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${reconciling ? "animate-spin" : ""}`}
            />
            <span>
              {reconciling ? "Verificando pago..." : "Verificar pago ahora"}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
