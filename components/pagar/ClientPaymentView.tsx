"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
  ShieldAlert,
  Smartphone,
} from "lucide-react";
import { amountToSpanishWords, formatMxn } from "@/lib/spanish-amount";
import type { Charge } from "@/lib/types";

export function ClientPaymentView({
  initialCharge,
}: {
  initialCharge: Charge;
}) {
  const [charge, setCharge] = useState<Charge>(initialCharge);
  const [qrSvg, setQrSvg] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [payingDemo, setPayingDemo] = useState(false);

  useEffect(() => {
    QRCode.toString(charge.qr_payload, {
      type: "svg",
      width: 220,
      margin: 3,
      errorCorrectionLevel: "M",
      color: { dark: "#1F1235", light: "#FFFFFF" },
    })
      .then(setQrSvg)
      .catch(() => setQrSvg(""));
  }, [charge.qr_payload]);

  useEffect(() => {
    if (charge.status === "PAID" || charge.status === "EXPIRED") return;

    const timer = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/v1/charges/create?charge_id=${encodeURIComponent(
            charge.charge_id
          )}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { charge?: Charge };
        if (data.charge && data.charge.status !== charge.status) {
          setCharge(data.charge);
        }
      } catch {
        // Reintentar
      }
    }, 2500);

    return () => clearInterval(timer);
  }, [charge.charge_id, charge.status]);

  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(
        charge.pey_reference || charge.charge_id
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard bloqueado
    }
  };

  const approveDemoPayment = async () => {
    setPayingDemo(true);
    try {
      const res = await fetch("/api/v1/hardware/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "simulate_paid",
          charge_id: charge.charge_id,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { charge?: Charge };
        if (data.charge) setCharge(data.charge);
      }
    } finally {
      setPayingDemo(false);
    }
  };

  if (charge.status === "PAID") {
    return (
      <div className="flex min-h-[100dvh] flex-col justify-between bg-[#059669] p-6 text-white">
        <div className="text-center">
          <span className="rounded-full bg-white/20 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wide">
            Comprobante de Pago • 0% Comisión
          </span>
        </div>

        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-white text-[#059669] shadow-xl">
            <CheckCircle2 className="h-16 w-16" />
          </div>
          <h1 className="text-2xl font-black">¡Pago Confirmado!</h1>
          <p className="mt-1 text-5xl font-black">{formatMxn(charge.amount)}</p>
          <p className="mt-1 text-base font-bold capitalize text-emerald-100">
            {amountToSpanishWords(charge.amount)}
          </p>
          <p className="mt-3 text-sm font-semibold text-emerald-50">
            Taquería El Paisa — {charge.concept}
          </p>
        </div>

        <a
          href={`https://wa.me/?text=${encodeURIComponent(
            `Comprobante de pago por ${formatMxn(
              charge.amount
            )} en Taquería El Paisa (${charge.charge_id}).`
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-4 text-base font-black text-[#047857] shadow-lg"
        >
          <MessageCircle className="h-5 w-5" />
          <span>Guardar Comprobante por WhatsApp</span>
        </a>
      </div>
    );
  }

  if (charge.status === "EXPIRED" || charge.status === "FAILED") {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#FEF2F2] p-6 text-center text-[#1F1235]">
        <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-[#DC2626] text-white">
          <ShieldAlert className="h-12 w-12" />
        </div>
        <h1 className="text-2xl font-black text-[#B91C1C]">
          Este cobro ya venció
        </h1>
        <p className="mt-2 text-base font-medium text-[#5E4B7B]">
          Pídele al puesto un nuevo código para pagar{" "}
          {formatMxn(charge.amount)}.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-lavender-canvas flex min-h-[100dvh] flex-col justify-between text-[#1F1235]">
      <header className="bg-purple-header rounded-b-[2rem] px-5 pb-6 pt-6 text-center text-white shadow-md">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-1 text-xs font-extrabold">
          <Clock className="h-3.5 w-3.5" />
          Pago directo con tu banco • Sin comisiones
        </span>
        <h1 className="mt-3 text-xl font-black">Taquería El Paisa</h1>
        <p className="text-sm font-medium text-purple-100">{charge.concept}</p>
        <p className="mt-2 text-5xl font-black">{formatMxn(charge.amount)}</p>
        <p className="mt-0.5 text-sm font-bold capitalize text-purple-100">
          {amountToSpanishWords(charge.amount)}
        </p>
      </header>

      <div className="my-4 flex flex-col items-center px-5">
        <div className="rounded-3xl border-2 border-[#DDD0FA] bg-white p-4 shadow-lg">
          {qrSvg ? (
            <div
              className="h-[210px] w-[210px]"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          ) : (
            <div className="flex h-[210px] w-[210px] items-center justify-center text-sm font-bold text-[#5E4B7B]">
              Cargando cuadro...
            </div>
          )}
        </div>
        <p className="mt-3 max-w-xs text-center text-sm font-semibold text-[#5E4B7B]">
          Abre la app de tu banco en México (BBVA, Santander, Banorte, Nu,
          Mercado Pago, etc.) y escanea este código.
        </p>
      </div>

      <div className="space-y-2.5 px-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={copyReference}
          className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#DDD0FA] bg-white px-4 py-3.5 text-sm font-extrabold text-[#5F259F]"
        >
          <Copy className="h-4 w-4" />
          <span>
            {copied
              ? "¡Referencia copiada!"
              : `Copiar número de referencia`}
          </span>
        </button>

        {charge.mode === "demo" && (
          <button
            type="button"
            disabled={payingDemo}
            onClick={approveDemoPayment}
            className="bg-purple-cta tap-target flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-4 text-base font-black text-white shadow-lg active:scale-[0.98]"
          >
            <Smartphone className="h-5 w-5" />
            <span>
              {payingDemo
                ? "Confirmando pago..."
                : "Probar Pago (Demo)"}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
