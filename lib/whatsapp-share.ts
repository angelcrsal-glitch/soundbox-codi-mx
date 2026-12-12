import { formatMxn } from "@/lib/spanish-amount";
import type { Charge } from "@/lib/types";

function resolveMerchantLabel(businessName?: string): string | null {
  const trimmed = businessName?.trim();
  if (!trimmed || trimmed === "Mi Negocio") {
    return null;
  }
  return trimmed;
}

export function buildPaymentLinkWhatsAppUrl(
  charge: Pick<Charge, "amount" | "concept" | "payment_url">,
  businessName?: string
): string {
  const merchant = resolveMerchantLabel(businessName);
  const merchantPrefix = merchant ? ` en ${merchant}` : "";
  const message = `Hola, aquí tienes tu enlace para pagar ${formatMxn(
    charge.amount
  )}${merchantPrefix} (${charge.concept}) sin comisiones: ${charge.payment_url}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function buildReceiptWhatsAppUrl(
  charge: Pick<
    Charge,
    | "amount"
    | "concept"
    | "charge_id"
    | "pey_reference"
    | "paid_at"
    | "updated_at"
    | "created_at"
    | "seller_name"
  >,
  businessName?: string
): string {
  const timestamp = charge.paid_at || charge.updated_at || charge.created_at;
  const formattedDate = new Date(timestamp).toLocaleString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const folio = charge.pey_reference || charge.charge_id;
  const merchant =
    businessName && businessName.trim()
      ? businessName.trim()
      : "Klin Soundbox";

  const lines = [
    "*Comprobante de pago — Klin Soundbox*",
    `Comercio: ${merchant}`,
    `Monto: ${formatMxn(charge.amount)} MXN`,
    `Concepto: ${charge.concept}`,
    "Estado: Pagado y confirmado",
    `Fecha: ${formattedDate}`,
    `Folio: ${folio}`,
    "",
    "Pago con CoDi® liquidado al instante sin comisiones mediante Klin Soundbox.",
  ];

  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
}
