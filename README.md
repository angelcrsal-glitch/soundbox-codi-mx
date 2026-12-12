![Klin Soundbox Mk.1](docs/soundbox-codi-mk1-cover.png)

# Klin Soundbox — Bocina inteligente de cobro por voz · para pagos con CoDi®

> **Elevator Pitch:** En México los comercios pequeños pierden más del 4% de cada venta en comisiones de terminales tradicionales o sufren fraudes todos los días con capturas falsas de transferencias. **Klin Soundbox** adapta para México y Latinoamérica el modelo masivo de PhonePe/Paytm (India) y WeChat (China): una terminal Web App y una bocina física IoT (**ESP32**) que confirman cada pago liquidado en voz alta al instante —integrada en su primera fase para pagos con **CoDi®** (0% comisión) mediante el API de **Pey**— sin revisar el celular. El hardware se autofinancia desde el Día 1 con `$249 MXN` de activación más `$99 MXN/mes`, ofreciendo al comercio un retorno de **6.1×** en ahorro y generando historial transaccional verificado para originar microcréditos PyME.

---

## Enlaces del Proyecto

* **App en Producción (PWA):** https://soundbox-codi-mx.vercel.app
* **Demo en Vivo (Videos e Imágenes):** https://drive.google.com/drive/folders/13AiyagbPHa0PsoueQWd0GCpVqYuypR2e
* **Modelo de Negocio (PDF, 10 láminas):** [`docs/Soundbox_CoDi_Modelo_de_Negocio.pdf`](docs/Soundbox_CoDi_Modelo_de_Negocio.pdf)
* **Diseño de Placa Hardware (Mk.1):** [`docs/DISENO_PLACA_MK1.md`](docs/DISENO_PLACA_MK1.md)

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

## Hardware Mk.1 (5 cables directos, sin LEDs ni resistencias)

Inspirado en las Soundbox comerciales de India y China: **sin pantalla OLED, sin LEDs y sin resistencias externas**, priorizando durabilidad y bajo costo en mostrador.

![Diseño de la placa Klin Soundbox Mk.1](docs/soundbox-mk1-board.svg)

| Pin en ESP32 DevKit V1 | Pin en MAX98357A | Función |
| :--- | :--- | :--- |
| `VIN` (`5V`) | `VIN` | Alimentación de `5 V` (cargador USB o Power Bank) |
| `GND` | `GND` | Tierra común |
| `GPIO 25` (`D25`) | `LRC` (`WS`) | Reloj de canal I2S |
| `GPIO 26` (`D26`) | `BCLK` (`SCK`) | Reloj de bits I2S |
| `GPIO 27` (`D27`) | `DIN` (`SD`) | Audio digital I2S |
| *(Bornera)* | `+` y `-` → Bocina `8 Ω / 1.5 W` | Salida amplificada directa |

* Confirmación por voz automática al enlazar Wi-Fi (**"Soundbox conectada"**) y anuncios dinámicos en español al liquidarse cada pago vía `MQTT TLS (8883)`.
* Especificación resumida de placa y lista de materiales en [`docs/DISENO_PLACA_MK1.md`](docs/DISENO_PLACA_MK1.md).

---

## Seguridad en Producción

* **Webhooks Pey verificados:** validación criptográfica `HMAC-SHA256` con ventana anti-replay de `300 s` e idempotencia estricta en `webhook_events` ([`lib/pey.ts`](lib/pey.ts), [`app/api/v1/webhooks/pey/route.ts`](app/api/v1/webhooks/pey/route.ts)).
* **Base de datos blindada:** Row Level Security (`RLS`) habilitado en todas las tablas de Supabase (`merchants`, `shifts`, `charges`, `webhook_events`).
* **Endpoints protegidos:** `POST /api/v1/hardware/test` bloqueado (`403`) automáticamente cuando `NODE_ENV=production`.
* **Control en mostrador:** protección opcional por **PIN de 4 dígitos** para evitar que personal operativo modifique la CLABE o revise el corte completo.

---

## Modelo de Negocio (SaaS + Hardware-as-a-Service)

* **Hardware-as-a-Service autofinanciado:** cuota única de activación (`$249 MXN`) que cubre el costo de fabricación desde la primera unidad.
* **Suscripción SaaS accesible:** renta mensual fija (`$99 MXN/mes`) con retorno estimado de **6.1×** en ahorro frente a comisiones de terminales tradicionales (`4.06%`).
* **Capa de datos bancables:** historial transaccional 100% verificado por Banxico/Pey para originación de microcréditos PyME con bancos aliados.

Ver el análisis financiero y proyecciones completas (de 10 a 10,000 comercios) en [`docs/Soundbox_CoDi_Modelo_de_Negocio.pdf`](docs/Soundbox_CoDi_Modelo_de_Negocio.pdf).

---

## Roadmap — Próximas Mejoras (Mk.2 y Plataforma)

1. **QR Fijo y Físico en Mostrador:** modo de QR estático reutilizable (`amount: 0`, sin expiración vía API de Pey) impreso directamente al frente de la carcasa para cobrar sin pasos manuales en caja.
2. **Hardware Mk.2 más eficiente económica y funcionalmente:** transición de módulos de desarrollo a una **PCB integrada a medida**, menor costo unitario en volumen, **batería recargable interna USB-C**, gabinete compacto con soporte frontal para QR y variante **4G / eSIM** para puestos sin Wi-Fi.
3. **Facturación electrónica automática (CFDI 4.0):** integración con PAC/SAT para emitir y entregar la factura del cliente automáticamente junto con el comprobante por WhatsApp.
4. **SKUs, catálogo rápido e inventarios:** evolución a punto de venta ligero con registro de productos, descuento automático de stock en tiempo real, alertas de resurtido y métricas por artículo.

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
├── docs/
│   ├── soundbox-codi-mk1-cover.png           # Portada 3D Klin Soundbox Mk.1
│   ├── soundbox-mk1-board.svg                # Diagrama resumido de placa (5 cables)
│   ├── DISENO_PLACA_MK1.md                   # Especificación y BOM de hardware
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

*Klin Soundbox es un proyecto independiente compatible con pagos CoDi® mediante el API de pey. CoDi® es una marca registrada de Banco de México.*
