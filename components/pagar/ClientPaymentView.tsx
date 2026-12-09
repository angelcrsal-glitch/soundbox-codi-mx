"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  MessageCircle,
  Send,
  ShieldAlert,
  Smartphone,
} from "lucide-react";
import { amountToSpanishWords, formatMxn } from "@/lib/spanish-amount";
import type { Charge } from "@/lib/types";

const PHONE_STORAGE_KEY = "soundbox_codi_client_phone";

export function ClientPaymentView({
  initialCharge,
}: {
  initialCharge: Charge;
}) {
  const [charge, setCharge] = useState<Charge>(initialCharge);
  const [qrSvg, setQrSvg] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [pushSending, setPushSending] = useState(false);
  const [pushSent, setPushSent] = useState(false);
  const [linkLoading, setLinkLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [payingDemo, setPayingDemo] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PHONE_STORAGE_KEY);
      if (saved && /^[0-9]{10}$/.test(saved)) {
        setPhone(saved);
      }
    } catch {
      // Almacenamiento bloqueado en navegación privada
    }
  }, []);

  useEffect(() => {
    QRCode.toString(charge.qr_payload, {
      type: "svg",
      width: 210,
      margin: 3,
      errorCorrectionLevel: "M",
      color: { dark: "#1F1235", light: "#FFFFFF" },
    })
      .then(setQrSvg)
      .catch(() => setQrSvg(""));
  }, [charge.qr_payload]);

  useEffect(() => {
    if (charge.status === "PAID" || charge.status === "EXPIRED") return;

    let tick = 0;
    const timer = setInterval(async () => {
      tick += 1;
      try {
        if (charge.mode === "live" && tick % 2 === 0) {
          const recRes = await fetch("/api/v1/reconcile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ charge_id: charge.charge_id }),
          });
          if (recRes.ok) {
            const recData = (await recRes.json()) as { reconciled?: Charge[] };
            const next = recData.reconciled?.[0];
            if (next && next.status !== charge.status) {
              setCharge(next);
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
          setCharge(data.charge);
        }
      } catch {
        // Reintentar
      }
    }, 2500);

    return () => clearInterval(timer);
  }, [charge.charge_id, charge.mode, charge.status]);

  const sendPushToMyBank = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, "");
    if (!/^[0-9]{10}$/.test(digits)) {
      setActionError("Escribe tu número celular de 10 dígitos.");
      return;
    }

    setActionError(null);
    setPushSending(true);
    try {
      try {
        window.localStorage.setItem(PHONE_STORAGE_KEY, digits);
      } catch {
        // Ignorar
      }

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
        setActionError(data.error || "No se pudo enviar el cobro a tu banco.");
        return;
      }
      if (data.already_paid && data.charge) {
        setCharge(data.charge);
        return;
      }
      setPushSent(true);
    } catch {
      setActionError("Error de red al enviar notificación CoDi.");
    } finally {
      setPushSending(false);
    }
  };

  const openPeyCheckout = async () => {
    setActionError(null);
    setLinkLoading(true);
    try {
      const res = await fetch("/api/v1/charges/payment-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ charge_id: charge.charge_id }),
      });
      const data = (await res.json()) as {
        checkout_url?: string;
        already_paid?: boolean;
        charge?: Charge;
        error?: string;
      };
      if (!res.ok) {
        setActionError(data.error || "No se pudo abrir la pasarela Pey.");
        return;
      }
      if (data.already_paid && data.charge) {
        setCharge(data.charge);
        return;
      }
      if (data.checkout_url) {
        window.location.href = data.checkout_url;
      }
    } catch {
      setActionError("Error de red al generar la liga de pago.");
    } finally {
      setLinkLoading(false);
    }
  };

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

      <main className="my-4 space-y-3 px-5">
        {/* Opción 1: Cero fricción en el mismo celular — Push CoDi directo a su banco */}
        <form
          onSubmit={sendPushToMyBank}
          className="rounded-3xl border-2 border-[#DDD0FA] bg-white p-4 shadow-lg shadow-purple-900/5"
        >
          <p className="text-sm font-black text-[#1F1235]">
            Pagar desde este mismo celular (CoDi)
          </p>
          <p className="mt-0.5 text-xs font-medium text-[#5E4B7B]">
            Te enviamos el cobro directo a tu app del banco (BBVA, Santander,
            Banorte, Nu, Mercado Pago, Spin, etc.).
          </p>

          <label className="mt-3 block text-xs font-extrabold text-[#4C1D95]">
            Tu número celular (10 dígitos)
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={10}
              placeholder="Ej. 5512345678"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
              className="mt-1.5 w-full rounded-2xl border-2 border-[#DDD0FA] bg-[#FAF8FF] px-4 py-3.5 text-lg font-black tracking-wider text-[#1F1235] outline-none focus:border-[#7C3AED]"
            />
          </label>

          <button
            type="submit"
            disabled={pushSending}
            className="bg-purple-cta tap-target mt-3 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-4 text-base font-black text-white shadow-md active:scale-[0.98]"
          >
            <Send className="h-5 w-5" />
            <span>
              {pushSending
                ? "Enviando a tu banco..."
                : pushSent
                  ? "Volver a enviar cobro a mi banco"
                  : "Enviar cobro a mi app del banco"}
            </span>
          </button>

          {pushSent && (
            <div className="mt-3 rounded-2xl border border-[#6EE7B7] bg-[#ECFDF5] p-3 text-xs font-bold text-[#047857]">
              📲 ¡Listo! Revisa la notificación en tu celular, entra a tu app
              del banco y autoriza el pago de {formatMxn(charge.amount)}.
            </div>
          )}

          {actionError && (
            <div className="mt-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-bold text-[#B91C1C]">
              {actionError}
            </div>
          )}
        </form>

        {/* Opción 2: Pasarela rápida alojada por Pey */}
        {charge.mode === "live" && (
          <button
            type="button"
            disabled={linkLoading}
            onClick={openPeyCheckout}
            className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#C4B5FD] bg-white px-4 py-3.5 text-sm font-black text-[#4C1D95] active:scale-[0.98]"
          >
            <ExternalLink className="h-4 w-4" />
            <span>
              {linkLoading
                ? "Abriendo pasarela Pey..."
                : "Pagar en pasarela rápida Pey"}
            </span>
          </button>
        )}

        {/* Opción 3: QR CoDi bancario para escanear desde otro teléfono */}
        <details className="rounded-2xl border border-[#DDD0FA] bg-white p-3">
          <summary className="flex cursor-pointer items-center justify-between text-xs font-extrabold text-[#5E4B7B]">
            <span>¿Vas a escanear desde otro teléfono o app del banco?</span>
            <ChevronDown className="h-4 w-4" />
          </summary>

          <div className="mt-3 flex flex-col items-center">
            <div className="rounded-2xl border border-[#E4D9FC] bg-white p-3">
              {qrSvg ? (
                <div
                  className="h-[200px] w-[200px]"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
              ) : (
                <div className="flex h-[200px] w-[200px] items-center justify-center text-xs font-bold text-[#5E4B7B]">
                  Cargando cuadro...
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={copyReference}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#DDD0FA] bg-[#FAF8FF] px-3 py-2.5 text-xs font-extrabold text-[#5F259F]"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>
                {copied ? "¡Referencia copiada!" : "Copiar número de referencia"}
              </span>
            </button>
          </div>
        </details>

        {charge.mode === "demo" && (
          <button
            type="button"
            disabled={payingDemo}
            onClick={approveDemoPayment}
            className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl bg-[#ECFDF5] px-4 py-3.5 text-sm font-black text-[#047857] ring-1 ring-[#6EE7B7] active:scale-[0.98]"
          >
            <Smartphone className="h-4 w-4" />
            <span>
              {payingDemo ? "Confirmando pago..." : "Probar Pago (Demo)"}
            </span>
          </button>
        )}
      </main>

      <footer className="px-5 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-[11px] font-semibold text-[#6E5C8A]">
        Al autorizar el pago en tu banco, esta pantalla y la bocina del puesto
        se confirman al instante.
      </footer>
    </div>
  );
}
