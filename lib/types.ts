export type ChargeStatus =
  | "PENDING"
  | "PAID"
  | "EXPIRED"
  | "FAILED"
  | "PENDING_RECONCILIATION";

export interface Charge {
  id: string;
  charge_id: string;
  merchant_id: string;
  shift_id: string | null;
  seller_name: string;
  amount: number;
  currency: "MXN";
  concept: string;
  status: ChargeStatus;
  pey_reference: string | null;
  qr_payload: string;
  payment_url: string;
  soundbox_announced_at: string | null;
  paid_at: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
  mode?: "live" | "demo";
}

export interface CreateChargeInput {
  amount: number;
  concept?: string;
  seller_name?: string;
  shift_id?: string;
  charge_id?: string;
}

export interface SoundboxPaidMessage {
  event_id: string;
  charge_id: string;
  amount: number;
  currency: "MXN";
  spoken_text: string;
  audio_url: string;
  seller_name: string;
  paid_at: string;
}

export interface SellerBreakdown {
  seller_name: string;
  paid_count: number;
  total_mxn: number;
  saved_vs_terminal_mxn: number;
}

export interface ShiftSummary {
  merchant_name: string;
  puesto_name: string;
  total_paid_mxn: number;
  paid_count: number;
  pending_count: number;
  expired_count: number;
  average_ticket_mxn: number;
  saved_vs_terminal_mxn: number;
  terminal_fee_rate: number;
  seller_breakdown: SellerBreakdown[];
  charges: Charge[];
  storage_mode: "supabase" | "demo";
}

export interface OfflineQueueItem {
  charge_id: string;
  amount: number;
  concept: string;
  seller_name: string;
  qr_payload: string;
  payment_url: string;
  status: "PENDING_RECONCILIATION";
  created_at: string;
  expires_at: string;
  last_sync_attempt?: string;
}

export interface HardwareStatus {
  mqtt_configured: boolean;
  pey_live_configured: boolean;
  supabase_configured: boolean;
  topic_prefix: string;
  app_url: string;
}
