-- ============================================================================
-- Soundbox CoDi MX (V5) — Migración Inicial Supabase (PostgreSQL + Realtime)
-- Tablas: merchants, shifts, charges, webhook_events
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Comercios / Puestos
CREATE TABLE IF NOT EXISTS merchants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  rfc TEXT,
  clabe_masked TEXT,
  mqtt_topic_prefix TEXT NOT NULL DEFAULT 'soundbox/puesto01',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Turnos por Puesto / Empleado (sin acceso bancario del dueño)
CREATE TABLE IF NOT EXISTS shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  seller_name TEXT NOT NULL,
  puesto_name TEXT NOT NULL,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 3. Cobros CoDi (idempotencia por charge_id)
CREATE TABLE IF NOT EXISTS charges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  charge_id TEXT UNIQUE NOT NULL,
  merchant_id UUID NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  shift_id UUID REFERENCES shifts(id) ON DELETE SET NULL,
  seller_name TEXT NOT NULL DEFAULT 'Caja Principal',
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'MXN',
  concept TEXT NOT NULL DEFAULT 'Cobro en mostrador',
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
    status IN ('PENDING', 'PAID', 'EXPIRED', 'FAILED', 'PENDING_RECONCILIATION')
  ),
  pey_reference TEXT,
  qr_payload TEXT NOT NULL,
  payment_url TEXT NOT NULL,
  soundbox_announced_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Bitácora idempotente de Standard Webhooks de Pey
CREATE TABLE IF NOT EXISTS webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT UNIQUE NOT NULL,
  charge_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  signature_valid BOOLEAN NOT NULL DEFAULT FALSE,
  raw_payload JSONB NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices de consulta rápida y llaves foráneas
CREATE INDEX IF NOT EXISTS idx_shifts_merchant_id ON shifts(merchant_id);
CREATE INDEX IF NOT EXISTS idx_charges_merchant_id ON charges(merchant_id);
CREATE INDEX IF NOT EXISTS idx_charges_charge_id ON charges(charge_id);
CREATE INDEX IF NOT EXISTS idx_charges_status ON charges(status);
CREATE INDEX IF NOT EXISTS idx_charges_shift_id ON charges(shift_id);
CREATE INDEX IF NOT EXISTS idx_charges_created_at_desc ON charges(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhook_events_charge_id ON webhook_events(charge_id);

-- Trigger para actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_charges_updated_at'
  ) THEN
    CREATE TRIGGER trg_charges_updated_at
      BEFORE UPDATE ON charges
      FOR EACH ROW
      EXECUTE FUNCTION set_updated_at();
  END IF;
END $$;

-- Seguridad Row Level Security (RLS) en tablas expuestas
ALTER TABLE merchants ENABLE ROW LEVEL SECURITY;
ALTER TABLE shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE charges ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;

-- Solo lectura pública en charges para Supabase Realtime (sin RFC/CLABE ni escrituras)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'charges'
      AND policyname = 'Realtime read charges'
  ) THEN
    CREATE POLICY "Realtime read charges"
      ON charges
      FOR SELECT
      TO anon, authenticated
      USING (TRUE);
  END IF;
END $$;

GRANT SELECT ON TABLE public.charges TO anon, authenticated;

-- Habilitar Supabase Realtime para la tabla charges (pantalla verde instantánea)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'charges'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE charges;
    END IF;
  END IF;
END $$;

-- Datos semilla iniciales (Puesto 01 + Turno Matutino)
INSERT INTO merchants (id, slug, name, rfc, clabe_masked, mqtt_topic_prefix)
VALUES (
  '11111111-1111-4111-8111-111111111101',
  'puesto01',
  'Taquería El Paisa - Puesto 01',
  'XAXX010101000',
  '**** **** **** 4821',
  'soundbox/puesto01'
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO shifts (id, merchant_id, seller_name, puesto_name, is_active)
VALUES (
  '22222222-2222-4222-8222-222222222201',
  '11111111-1111-4111-8111-111111111101',
  'Carlos (Mostrador)',
  'Puesto 01 — Metro Universidad',
  TRUE
)
ON CONFLICT (id) DO NOTHING;
