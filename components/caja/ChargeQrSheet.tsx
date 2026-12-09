"use client";

import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MessageCircle,
  ShieldAlert,
  Volume2,
  X,
} from "lucide-react";
import { announcePaymentOnPhone } from "@/lib/browser-soundbox";
import { amountToSpanishWords, formatMxn } from "@/lib/spanish-amount";
import { getBrowserSupabase } from "@/lib/supabase";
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
  const [charge, setCharge] = useState<Charge>(initialCharge);
  const [qrMode, setQrMode] = useState<"camera" | "bank">("camera");
  const [qrSvg, setQrSvg] = useState<string>("");
  const [simulating, setSimulating] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(900);
  const [announcedLocally, setAnnouncedLocally] = useState(false);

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

  const activeQrContent =
    qrMode === "camera" ? charge.payment_url : charge.qr_payload;

  useEffect(() => {
    QRCode.toString(activeQrContent, {
      type: "svg",
      width: 240,
      margin: 3,
      errorCorrectionLevel: "M",
      color: { dark: "#1F1235", light: "#FFFFFF" },
    })
      .then(setQrSvg)
      .catch(() => setQrSvg(""));
  }, [activeQrContent]);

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

  const simulatePayment = async (
    action: "simulate_paid" | "simulate_expired"
  ) => {
    setSimulating(true);
    try {
      const res = await fetch("/api/v1/hardware/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          charge_id: charge.charge_id,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { charge?: Charge };
        if (data.charge) {
          handleStatusTransition(data.charge);
        }
      }
    } finally {
      setSimulating(false);
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `Hola, aquí tienes tu enlace para pagar ${formatMxn(
      charge.amount
    )} (${charge.concept}) sin comisiones: ${charge.payment_url}`
  )}`;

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
            href={whatsappUrl}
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

  // ESTADO 3: CUADRO DE COBRO ESTILO STANDEE DE MOSTRADOR (INDIA / CHINA)
  return (
    <div className="bg-lavender-canvas fixed inset-0 z-50 mx-auto flex max-w-md flex-col justify-between overflow-y-auto text-[#1F1235]">
      <div className="bg-purple-header flex items-center justify-between px-5 py-4 text-white shadow-md">
        <div>
          <p className="text-base font-black">Muéstrale este cuadro a tu cliente</p>
          <p className="flex items-center gap-1.5 text-xs font-bold text-purple-100">
            <Clock className="h-3.5 w-3.5" />
            <span>Válido por {mm}:{ss} min</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-2xl bg-white/20 px-4 py-2 text-sm font-extrabold text-white"
        >
          Cerrar
        </button>
      </div>

      <div className="my-3 flex flex-col items-center px-5 text-center">
        {/* Tarjeta blanca estilo standee PhonePe */}
        <div className="w-full rounded-[2rem] border-2 border-[#DDD0FA] bg-white p-5 shadow-xl shadow-purple-900/10">
          <p className="text-sm font-bold text-[#5E4B7B]">{charge.concept}</p>
          <p className="mt-0.5 text-5xl font-black text-[#1F1235]">
            {formatMxn(charge.amount)}
          </p>
          <p className="mt-0.5 text-sm font-extrabold capitalize text-[#5F259F]">
            {amountToSpanishWords(charge.amount)}
          </p>

          <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F3EEFF] p-1 text-xs font-extrabold">
            <button
              type="button"
              onClick={() => setQrMode("camera")}
              className={`rounded-xl px-2 py-2 transition ${
                qrMode === "camera"
                  ? "bg-white text-[#4C1D95] shadow-sm"
                  : "text-[#5E4B7B]"
              }`}
            >
              📷 Cámara normal
            </button>
            <button
              type="button"
              onClick={() => setQrMode("bank")}
              className={`rounded-xl px-2 py-2 transition ${
                qrMode === "bank"
                  ? "bg-white text-[#4C1D95] shadow-sm"
                  : "text-[#5E4B7B]"
              }`}
            >
              🏦 App del banco
            </button>
          </div>

          <div className="mx-auto mt-3 inline-block rounded-3xl border-2 border-[#E4D9FC] bg-white p-3">
            {qrSvg ? (
              <div
                className="h-[210px] w-[210px]"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            ) : (
              <div className="flex h-[210px] w-[210px] items-center justify-center text-sm font-bold text-[#5E4B7B]">
                Preparando cuadro...
              </div>
            )}
          </div>

          <div className="mt-4 space-y-1.5 rounded-2xl bg-[#F3EEFF] p-3 text-left text-sm font-bold text-[#3B146B]">
            <p>
              {qrMode === "camera"
                ? "1. Tu cliente apunta la cámara normal de su celular y toca el enlace."
                : "1. Tu cliente lo escanea desde la sección CoDi de su app bancaria."}
            </p>
            <p>2. Tu bocina y tu pantalla te avisarán cuando caiga el dinero.</p>
          </div>
        </div>

        <div className="mt-3 flex w-full items-center gap-2.5 rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] px-4 py-3 text-left text-xs font-extrabold text-[#92400E]">
          <AlertTriangle className="h-5 w-5 shrink-0 text-[#D97706]" />
          <span>
            Importante: Espera a que la pantalla se ponga VERDE y suene la voz
            antes de entregar.
          </span>
        </div>
      </div>

      <div className="space-y-2.5 px-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-purple-cta tap-target flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-base font-black text-white shadow-md active:scale-[0.98]"
        >
          <MessageCircle className="h-5 w-5" />
          <span>Mandar cobro por WhatsApp</span>
        </a>

        {charge.mode === "live" ? (
          <div className="space-y-2 rounded-2xl border border-[#C4B5FD] bg-[#F3EEFF] p-3 text-center">
            <p className="text-xs font-extrabold text-[#4C1D95]">
              Código CoDi oficial activo • El pago cae directo a tu cuenta sin comisiones
            </p>
            <button
              type="button"
              disabled={reconciling}
              onClick={verifyBankPaymentNow}
              className="min-h-[42px] w-full rounded-xl border border-[#C4B5FD] bg-white px-3 py-2 text-xs font-black text-[#4C1D95] active:scale-[0.98]"
            >
              {reconciling ? "Consultando a Banxico / Pey..." : "¿Ya pagó? Verificar en banco ahora"}
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#DDD0FA] bg-white p-3">
            <p className="mb-2 text-center text-xs font-extrabold uppercase tracking-wide text-[#5E4B7B]">
              Modo de Prueba (sin banco)
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={simulating}
                onClick={() => simulatePayment("simulate_paid")}
                className="min-h-[48px] rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs font-black text-[#047857] ring-1 ring-[#6EE7B7] active:scale-[0.98]"
              >
                {simulating ? "Probando..." : "Simular que ya pagó"}
              </button>

              <button
                type="button"
                disabled={simulating}
                onClick={() => simulatePayment("simulate_expired")}
                className="min-h-[48px] rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-black text-[#B91C1C] ring-1 ring-[#FECACA] active:scale-[0.98]"
              >
                Simular no pagado
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
