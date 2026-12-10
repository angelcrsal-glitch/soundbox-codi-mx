![Soundbox CoDi® Mk.1](docs/soundbox-codi-mk1-cover.png)

# Soundbox CoDi® — Cobros con 0% comisión y confirmación por voz

> **Elevator Pitch:** En México los comercios pequeños pierden más del 4% de cada venta en comisiones de terminales tradicionales o sufren fraudes todos los días con capturas falsas de transferencias. **Soundbox CoDi®** adapta para México el modelo masivo de PhonePe/Paytm (India) y WeChat (China): una terminal Web App conectada a la API oficial de **Pey** y **CoDi® de Banxico**, acoplada a una bocina física IoT (**ESP32**) que confirma cada pago liquidado en voz alta al instante, con **0% de comisión** y sin revisar el celular. El hardware se autofinancia desde el Día 1 con `$249 MXN` de activación más `$99 MXN/mes`, ofreciendo al comercio un retorno de **6.1×** en ahorro y generando historial transaccional verificado por Banxico para originar microcréditos PyME.

---

## Enlaces del Proyecto

* **App en Producción (PWA):** https://soundbox-codi-mx.vercel.app
* **Modelo de Negocio (PDF, 10 láminas):** [`docs/Soundbox_CoDi_Modelo_de_Negocio.pdf`](docs/Soundbox_CoDi_Modelo_de_Negocio.pdf)
* **Esquemático y Cableado ESP32:** [`firmware/esp32-soundbox/WIRING.md`](firmware/esp32-soundbox/WIRING.md)

---

## Arquitectura End-to-End (Tiempo Real)

```text
[PWA Cobrar (Next.js 16)]
        │  POST /api/v1/charges/create
        ▼
  [API Oficial Pey]  ── POST /codi/qr ──▶  [QR CoDi® Banxico en pantalla]
                                                   │
                                     Cliente escanea y paga desde su banco
                                                   │
                                                   ▼
[Webhook Firmado HMAC-SHA256]  ◀── codi.qr.payment_received ──  [Banxico / Pey]
        │
        ├──▶ [Supabase PostgreSQL + Realtime] ──▶ Pantalla VERDE instantánea en PWA
        │
        └──▶ [EMQX Cloud MQTT TLS (puerto 8883)] ──▶ [ESP32 + MAX98357A]
                                                          │
                                                          ▼
                                            "Pago recibido de ... pesos" (Voz I2S)
```

---

## Funcionalidades Principales

* **Inicio (`/`):** vista limpia del negocio, accesos rápidos y estado en vivo de la Soundbox conectada.
* **Cobrar (`/caja`):** caja minimalista sin fricción con generación en vivo de **QR oficial CoDi®**, confirmación visual inequívoca (pantalla verde), envío de enlace de cobro por WhatsApp, **comprobantes de pago limpios por WhatsApp** (sin reenviar ligas de cobro) y cola offline en `IndexedDB`.
* **Actividad (`/dueno`):** historial de ventas reales en tiempo real, cálculo automático de ahorro acumulado frente a terminal bancaria (`3.5% + IVA = 4.06%`), desglose por colaborador, resumen diario y **reenvío directo de comprobantes** por WhatsApp en cada venta pagada.
* **Soundbox (`/hardware`):** estado en tiempo real y asistente guiado de vinculación Wi-Fi sin cables ni lenguaje técnico (portal cautivo `Soundbox-Setup` + reinicio por **triple encendido** sin abrir el gabinete). Al conectarse al servidor IoT, la bocina reproduce un timbre y anuncia automáticamente **"Soundbox conectada"**.
* **Más (`/configuracion`):** personalización de nombre comercial y giro, cuenta CLABE, gestión de colaboradores en caja y bloqueo real con **PIN de 4 dígitos** para proteger Actividad y Configuración.

---

## Hardware ESP32 (5 cables directos, sin LEDs ni resistencias)

Inspirado en las Soundbox comerciales de India y China: **sin pantalla OLED, sin LEDs y sin resistencias externas**, priorizando durabilidad y bajo costo en mostrador.

| Pin en ESP32 DevKit V1 | Pin en MAX98357A | Función |
| :--- | :--- | :--- |
| `VIN` (`5V`) | `VIN` | Alimentación de `5 V` (cargador USB o Power Bank) |
| `GND` | `GND` | Tierra común |
| `GPIO 25` (`D25`) | `LRC` (`WS`) | Reloj de canal I2S |
| `GPIO 26` (`D26`) | `BCLK` (`SCK`) | Reloj de bits I2S |
| `GPIO 27` (`D27`) | `DIN` (`SD`) | Audio digital I2S |
| *(Bornera)* | `+` y `-` → Bocina `8 Ω / 1.5 W` | Salida amplificada directa |

* Audios locales almacenados en `LittleFS`: `/chime.wav` (timbre de confirmación) y `/connected.mp3` (**"Soundbox conectada"**), más voz dinámica en español vía `/api/v1/tts`.
* Detalles completos de conexión, diagrama Wokwi y comandos de `PlatformIO` en [`firmware/esp32-soundbox/WIRING.md`](firmware/esp32-soundbox/WIRING.md).

---

## Seguridad en Producción

* **Webhooks Pey verificados:** validación criptográfica `HMAC-SHA256` con ventana anti-replay de `300 s` e idempotencia estricta en `webhook_events` ([`lib/pey.ts`](lib/pey.ts), [`app/api/v1/webhooks/pey/route.ts`](app/api/v1/webhooks/pey/route.ts)).
* **Base de datos blindada:** Row Level Security (`RLS`) habilitado en todas las tablas de Supabase (`merchants`, `shifts`, `charges`, `webhook_events`).
* **Endpoints protegidos:** `POST /api/v1/hardware/test` bloqueado (`403`) automáticamente cuando `NODE_ENV=production`.
* **Control en mostrador:** protección opcional por **PIN de 4 dígitos** para evitar que personal operativo modifique la CLABE o revise el corte completo.

---

## Modelo de Negocio (SaaS + Hardware-as-a-Service)

Unit economics autofinanciados desde la primera unidad (activación **`$249 MXN`** vs. costo de fabricación **`$210 MXN` → `$140 MXN`** en volumen) y suscripción base de **`$99 MXN/mes`**:

| Escala | Comercios Activos | MRR Recurrente | ARR Total Estimado | Ahorro PyME vs. Terminal |
| :--- | :--- | :--- | :--- | :--- |
| **Piloto** | `10` | `$1,190 MXN` | `$16,770 MXN` | `$73,080 MXN/año` |
| **Tracción** | `100` | `$11,900 MXN` | `$167,700 MXN` | `$730,800 MXN/año` |
| **Crecimiento** | `1,000` | `$119,000 MXN` | `$1,628,000 MXN` | `$7.31M MXN/año` |
| **Escala Banco / País** | `10,000` | `$1,190,000 MXN` | `$16,280,000 MXN` | `$73.08M MXN/año` |

* **Capa de Datos Financieros:** a 10,000 comercios genera **18M de transacciones verificadas por Banxico al año**, habilitando originación de microcréditos PyME (`$50M+ MXN/año`) con bancos aliados. Ver el análisis completo en [`docs/Soundbox_CoDi_Modelo_de_Negocio.pdf`](docs/Soundbox_CoDi_Modelo_de_Negocio.pdf).

---

## Estructura del Repositorio

```text
soundbox-codi-mx/
├── app/
│   ├── page.tsx                        # Inicio minimalista y estado de la Soundbox
│   ├── caja/page.tsx                   # Terminal POS: monto, cobro QR CoDi® y WhatsApp
│   ├── dueno/page.tsx                  # Actividad: corte en vivo, ahorro y reenvío de comprobantes
│   ├── hardware/page.tsx               # Estado Soundbox y asistente de conexión Wi-Fi
│   ├── configuracion/page.tsx          # Perfil del negocio, CLABE, colaboradores y PIN
│   ├── pagar/[chargeId]/page.tsx       # Vista pública para pago y comprobante del cliente
│   └── api/v1/
│       ├── charges/create/route.ts     # Crea cobros CoDi® en Pey LIVE
│       ├── charges/payment-link/route.ts # Generación de Payment Link Pey
│       ├── charges/push/route.ts       # Notificación Push CoDi® (10 dígitos)
│       ├── webhooks/pey/route.ts       # Webhook HMAC-SHA256 -> Supabase -> MQTT TLS
│       ├── reconcile/route.ts          # Reconciliación activa de cobros pendientes/offline
│       ├── tts/route.ts                # Audio MP3 dinámico en español para ESP32
│       └── hardware/test/route.ts      # Resumen operativo (POST bloqueado en producción)
├── components/
│   ├── caja/                           # ChargeQrSheet (QR CoDi®, pantalla verde y comprobante)
│   ├── hardware/                       # SoundboxPairingWizard (guía Wi-Fi paso a paso)
│   ├── mobile/                         # SplashIntro, BrandLogo (glass), BottomNav, Icon3D, PinGate
│   └── pagar/                          # ClientPaymentView
├── lib/
│   ├── pey.ts                          # Cliente API Pey LIVE + verificación HMAC-SHA256
│   ├── mqtt.ts                         # Publicador MQTT TLS (8883) hacia ESP32
│   ├── charge-orchestrator.ts          # Orquestador idempotente de cobro y anuncio
│   ├── supabase.ts                     # Persistencia Supabase + fallback local
│   ├── whatsapp-share.ts               # Links de cobro vs. comprobantes limpios de pago
│   ├── merchant-config.ts              # Configuración del comercio y PIN en cliente
│   ├── offline-queue.ts                # Cola IndexedDB para zonas sin señal
│   ├── browser-soundbox.ts             # Síntesis de voz en navegador
│   └── spanish-amount.ts               # Conversión de montos a español y formato MXN
├── firmware/esp32-soundbox/
│   ├── esp32_soundbox.ino              # Wi-Fi Portal + NVS + Triple Reset + MQTT TLS + Audio I2S
│   ├── platformio.ini                  # Configuración PlatformIO (LittleFS + ESP32-audioI2S)
│   ├── WIRING.md                       # Guía de cableado de 5 cables sin LEDs ni resistencias
│   ├── diagram.json                    # Esquemático actualizado de placa y bocina 8 Ω
│   ├── secrets.h.example               # Plantilla de credenciales MQTT/Wi-Fi
│   └── data/                           # chime.wav y connected.mp3 ("Soundbox conectada")
├── docs/
│   ├── Soundbox_CoDi_Modelo_de_Negocio.pdf   # Presentación ejecutiva (10 láminas 16:9)
│   └── Soundbox_CoDi_Modelo_de_Negocio.html  # Fuente HTML del deck
├── supabase/migrations/001_init.sql    # Esquema PostgreSQL + RLS + Realtime
└── .env.example                        # Variables de entorno requeridas
```

---

## Ejecución Local

```bash
npm install
cp .env.example .env.local
npm run dev
```

Abre `http://localhost:3000` en tu navegador (o desde tu celular en la misma red Wi-Fi). Si no configuras llaves de producción en `.env.local`, el sistema entra automáticamente en modo demo local.

---

*CoDi® es una marca registrada de Banco de México.*
