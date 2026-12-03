# Soundbox CoDi MX — Hackatón México 2026 (V5)

**Soundbox CoDi (ESP32) + PWA Caja Rápida por Voz** para comercio informal y micronegocios de calle, usando **CoDi vía API de Pey (0% comisión)**, **Supabase PostgreSQL + Realtime**, **MQTT TLS (HiveMQ Cloud / EMQX)** y audio digital **I2S (MAX98357A + Bocina 3W)** optimizado **100% mobile-first para celulares**.

## Estructura del Monorepo

```text
soundbox-codi-mx/
├── app/
│   ├── caja/page.tsx                   # Vista 1: PWA Vendedor (botones gigantes, voz, QR, WhatsApp, offline)
│   ├── pagar/[chargeId]/page.tsx       # Vista 2: Enlace ligero de pago para el cliente (sin registro)
│   ├── dueno/page.tsx                  # Vista 3: Panel del Dueño (corte en vivo, ahorro vs 3.5% + IVA)
│   ├── hardware/page.tsx               # Vista móvil de diagnóstico y prueba Soundbox ESP32
│   └── api/v1/
│       ├── charges/create/route.ts     # Genera cobro CoDi en Pey LIVE (o modo demo Día 1)
│       ├── webhooks/pey/route.ts       # Valida firma HMAC -> Supabase -> MQTT TLS a ESP32
│       ├── reconcile/route.ts          # Reconciliación activa de cobros offline IndexedDB
│       ├── tts/route.ts                # Audio MP3 dinámico en español para ESP32-audioI2S
│       └── hardware/test/route.ts      # Disparador de pruebas MQTT/Soundbox y resumen en vivo
├── lib/
│   ├── pey.ts                          # Cliente API Pey LIVE + verificación Standard Webhooks HMAC
│   ├── mqtt.ts                         # Publicador MQTT TLS puerto 8883 -> Soundbox ESP32
│   ├── offline-queue.ts                # Cola IndexedDB para zonas de señal débil
│   ├── supabase.ts                     # Repositorio Supabase + fallback automático en memoria (Día 1)
│   ├── spanish-amount.ts               # Conversión de montos a español y parser de voz
│   └── charge-orchestrator.ts          # Orquestador idempotente de liquidación y anuncio Soundbox
├── firmware/esp32-soundbox/
│   ├── esp32_soundbox.ino              # Wi-Fi + MQTT TLS + Audio I2S MAX98357A + LED GPIO 2
│   ├── platformio.ini                  # Configuración PlatformIO (LittleFS + ESP32-audioI2S)
│   ├── secrets.h.example               # Plantilla credenciales Wi-Fi / Hotspot y Broker MQTT
│   └── data/chime.wav                  # Sonido de caja registradora local en LittleFS
├── supabase/migrations/001_init.sql    # Tablas merchants, shifts, charges, webhook_events + Realtime
├── assets/                             # Carátula imprimible QR para la Soundbox y guion demo
└── .env.example                        # Variables de entorno requeridas
```

## Inicio Rápido (Día 1 en Celular y Local)

```bash
npm install
npm run generate:chime
npm run dev
```

Abre `http://localhost:3000/caja` (o la IP local de tu Mac desde el navegador de tu celular en la misma red Wi-Fi).
Sin configurar `.env.local`, la app arranca automáticamente en **Modo Demo Local** para probar el flujo completo: teclado gigante, dictado por voz, QR CoDi, pantalla verde `PAGADO`, cola offline IndexedDB, panel del dueño y simulador MQTT.

## Cableado ESP32 ↔ MAX98357A (5 Cables Sin Soldadura)

- `ESP32 VIN (5V)` → `MAX98357A VIN`
- `ESP32 GND` → `MAX98357A GND`
- `ESP32 GPIO 25` → `MAX98357A LRC (WS)`
- `ESP32 GPIO 26` → `MAX98357A BCLK (SCK)`
- `ESP32 GPIO 27` → `MAX98357A DIN (SD)`
- Bocina `4 Ω / 3W` → bornera `[+]` y `[-]` del amplificador.
