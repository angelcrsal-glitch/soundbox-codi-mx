![Klin Soundbox Mk.1](docs/klin-soundbox-mk1-cover.png)

# Klin Soundbox — Bocina inteligente de cobro por voz · para pagos con CoDi®

> **Elevator Pitch:** En México los comercios pequeños pierden más del 4% de cada venta en comisiones de terminales tradicionales o sufren fraudes todos los días con capturas falsas de transferencias. **Klin Soundbox** adapta para México y Latinoamérica la experiencia de cobro auditivo de PhonePe/Paytm (India) y WeChat (China): una terminal Web App y una bocina física IoT (**ESP32**) que confirman cada pago liquidado en voz alta al instante —integrada en su primera fase para pagos con **CoDi®** (0% comisión) mediante el API de **pey**— sin necesidad de revisar el celular en hora pico.

---

## Enlaces del Proyecto

* **App en Producción (PWA):** https://klin-soundbox.vercel.app
* **Demo en Vivo (Videos e Imágenes):** https://drive.google.com/drive/folders/13AiyagbPHa0PsoueQWd0GCpVqYuypR2e
* **Diseño de Placa Hardware (Mk.1):** [`docs/DISENO_PLACA_MK1.md`](docs/DISENO_PLACA_MK1.md)

---

## El Problema Real en el Mostrador Mexicano

En México existe una paradoja en los pagos digitales: **CoDi® de Banxico ya existe, liquida en segundos y cobra `0%` de comisión**, pero millones de comercios pequeños (taquerías, tienditas, mercados, cafeterías, estéticas y negocios con varios turnos) siguen atrapados en el efectivo o perdiendo margen con terminales tradicionales.

El freno real no es financiero, es **operativo en el mostrador**, y se resume en cuatro fricciones diarias:

1. **Fuga constante de margen (`3.5% + IVA = 4.06%`):** en negocios de volumen alto y margen ajustado, pagar más de 4% por cada venta con tarjeta equivale a regalar varios días de utilidad cada mes.
2. **Fraude cotidiano con capturas falsas:** muchos comercios dejaron de aceptar transferencias porque clientes muestran comprobantes editados o pagos cancelados, y quien atiende en caja no tiene forma rápida e infalsificable de saber si el dinero realmente entró.
3. **Desconexión entre dueño y empleados:** ningún propietario quiere darle acceso a su aplicación bancaria personal a sus cajeros o meseros. Sin visibilidad segura, el dueño tiene que estar presente o contestar mensajes todo el día para confirmar cada transferencia.
4. **Fricción de "manos ocupadas" en hora pico:** quien atiende una plancha, barra o mostrador no puede soltar el pedido ni desbloquear un celular 50 veces al día para revisar movimientos bancarios.

---

## La Solución y Nuestro Valor Diferencial

**Klin Soundbox (Mk.1)** resuelve la última milla del cobro digital sin comisiones combinando **hardware autónomo en mostrador** con una **plataforma web en tiempo real**:

* **Hardware autónomo Mk.1 independiente del celular:** a diferencia de lectores o accesorios Bluetooth que dependen de estar emparejados y cerca del teléfono todo el día, **Klin Soundbox Mk.1 se conecta directamente a Internet (`Wi-Fi`)**. Se queda fija en el mostrador anunciando cada pago confirmado en voz alta, mientras el dueño supervisa ventas, turnos y ahorros en tiempo real desde la plataforma web aunque no esté en el local.
* **Atención simultánea en fila (sin cuellos de botella):** si un cliente tarda en autorizar su pago en el banco, el cajero puede cerrar la tarjeta actual (que sigue activa 15 minutos) y generar de inmediato otro QR o notificación Push para el siguiente cliente. Cada cobro se liquida y se anuncia por voz de manera independiente conforme entra el dinero.
* **Confirmación sonora inmediata e infalsificable:** convierte una transferencia invisible en un aviso de voz público en cuanto el banco liquida el pago (verificado vía webhook firmado), replicando el cambio conductual que masificó el cobro QR en India y China.
* **Control seguro para negocios con empleados:** los colaboradores cobran desde caja mediante **Código QR**, **Celular (Push CoDi® 10 dígitos)** o **WhatsApp** sin tener jamás acceso a la cuenta bancaria del dueño ni a la configuración protegida por PIN.

---

## Business Model Canvas (Resumen Estratégico)

| Bloque | Definición Estratégica — Klin Soundbox Mk.1 |
| :--- | :--- |
| **Segmentos de Clientes** | Micronegocios y PyMEs de alto flujo en México y LATAM: comida/taquerías, abarrotes, cafeterías, mercados, servicios locales y comercios con empleados en mostrador. |
| **Propuesta de Valor** | Cobros digitales con **0% de comisión**, eliminación de fraudes por capturas falsas, confirmación instantánea por voz en **hardware autónomo conectado a Internet (Mk.1)** y panel web en tiempo real para el dueño. |
| **Canales** | Adquisición digital directa (Web App PWA y envío del dispositivo Mk.1), distribuidoras locales, cámaras de comercio y recomendación directa entre comercios vecinos. |
| **Relación con Clientes** | Onboarding sin tecnicismos en minutos (vinculación Wi-Fi guiada tipo Alexa), soporte directo por WhatsApp y retención natural al convertirse en herramienta diaria de mostrador. |
| **Recursos Clave** | Hardware minimalista **Klin Soundbox Mk.1**, plataforma Web App PWA + infraestructura en tiempo real e integración oficial con rieles de pago instantáneo (CoDi® vía el API de pey). |
| **Actividades Clave** | Diseño y ensamble de hardware durable sin piezas frágiles, operación confiable de webhooks y mensajería IoT cifrada (`MQTT TLS`), y optimización continua de la experiencia de cobro en mostrador. |
| **Estructura de Costos** | Componentes y ensamble del hardware **Mk.1**, infraestructura cloud serverless y broker IoT de costo marginal bajo, logística de entrega y soporte operativo al comercio. |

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
* **Cobrar (`/caja`):** caja minimalista sin fricción con selector **Código QR | Celular** (generación en vivo de **QR oficial CoDi®** o notificación Push a 10 dígitos), soporte para múltiples cobros simultáneos activos, confirmación visual inequívoca (pantalla verde), envío de enlace de cobro por WhatsApp, **comprobantes de pago limpios por WhatsApp** y cola offline en `IndexedDB`.
* **Actividad (`/dueno`):** historial de ventas reales en tiempo real, cálculo automático de ahorro acumulado frente a terminal bancaria (`3.5% + IVA = 4.06%`), desglose por colaborador, resumen diario y **reenvío directo de comprobantes** por WhatsApp en cada venta pagada.
* **Soundbox (`/hardware`):** estado en tiempo real y asistente guiado de vinculación Wi-Fi sin cables ni lenguaje técnico (portal cautivo `Soundbox-Setup` + reinicio por **triple encendido** sin abrir el gabinete). Al conectarse al servidor IoT, la bocina reproduce un timbre y anuncia automáticamente **"Soundbox conectada"**.
* **Más (`/configuracion`):** personalización de nombre comercial y giro, cuenta CLABE, gestión de colaboradores en caja y bloqueo real con **PIN de 4 dígitos** para proteger Actividad y Configuración.

---

## Hardware Mk.1 (5 cables directos, sin LEDs ni resistencias)

Inspirado en las Soundbox comerciales de India y China: **sin pantalla OLED, sin LEDs y sin resistencias externas**, priorizando durabilidad y bajo costo en mostrador.

![Diseño de la placa Klin Soundbox Mk.1](docs/klin-soundbox-mk1-board.svg)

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

## Roadmap — Próximas Mejoras (Mk.2 y Plataforma)

1. **QR Fijo y Físico en Mostrador:** modo de QR estático reutilizable (`amount: 0`, sin expiración vía API de Pey) impreso directamente al frente de la carcasa para cobrar sin pasos manuales en caja.
2. **Hardware Mk.2 más eficiente económica y funcionalmente:** transición de módulos de desarrollo a una **PCB integrada a medida**, menor costo unitario en volumen, **batería recargable interna USB-C**, gabinete compacto con soporte frontal para QR y variante **4G / eSIM** para puestos sin Wi-Fi.
3. **Facturación electrónica automática (CFDI 4.0):** integración con PAC/SAT para emitir y entregar la factura del cliente automáticamente junto con el comprobante por WhatsApp.
4. **SKUs, catálogo rápido e inventarios:** evolución a punto de venta ligero con registro de productos, descuento automático de stock en tiempo real, alertas de resurtido y métricas por artículo.

---

## Estructura del Repositorio

```text
klin-soundbox/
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
│   ├── klin-soundbox-mk1-cover.png           # Portada 3D Klin Soundbox Mk.1
│   ├── klin-soundbox-mk1-board.svg           # Diagrama resumido de placa (5 cables)
│   └── DISENO_PLACA_MK1.md                   # Especificación y BOM de hardware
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
