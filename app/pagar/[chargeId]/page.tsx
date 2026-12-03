import { notFound } from "next/navigation";
import { ClientPaymentView } from "@/components/pagar/ClientPaymentView";
import { getChargeByChargeId } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function PagarClientePage({
  params,
}: {
  params: Promise<{ chargeId: string }>;
}) {
  const { chargeId } = await params;
  const charge = await getChargeByChargeId(chargeId);

  if (!charge) {
    notFound();
  }

  return <ClientPaymentView initialCharge={charge} />;
}
