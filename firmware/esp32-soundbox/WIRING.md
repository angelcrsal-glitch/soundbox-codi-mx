# Guía Paso a Paso de Cableado y Resistencias — Soundbox CoDi MX (Principiantes)

> **Diseño inspirado en India (Paytm / PhonePe) y China (Alipay / WeChat Pay):** Sin pantalla OLED (cero piezas frágiles bajo el sol o la grasa del puesto). Funciona 100% con **Carátula QR Impresa + Voz Fuerte de `3 W` + LED Verde de Confirmación + Botón Superior de "Repetir último cobro"**.
>
> **Regla de oro antes de empezar:** Desconecta el cable USB del ESP32 mientras conectas los cables. Cuando termines de revisar los colores, conecta el USB al Power Bank o a tu MacBook.

---

## 1. ¿Dónde necesito resistencias y dónde NO? (Las 3 Reglas)

Si nunca has armado un circuito, en esta maqueta se cumplen **3 reglas súper simples**:

1. **Módulo de Voz `MAX98357A` + Bocina `4Ω 3W` → `0 resistencias externas`:**
   - La plaquita del `MAX98357A` **ya trae soldadas de fábrica todas sus resistencias internas**. Sus 5 pines se conectan directo al ESP32 con cables Dupont Hembra-Hembra (sin protoboard y sin cautín).
2. **LED Verde Externo de 5 mm (`GPIO 4`) → `SÍ lleva 1 resistencia de 220 Ω`:**
   - Código de bandas de colores de la resistencia: **Rojo – Rojo – Café – Dorado** (`220 Ω`, o bien `330 Ω` Naranja-Naranja-Café-Dorado).
   - **¿Por qué es obligatoria?** El pin `GPIO 4` entrega `3.3 V` y un LED verde trabaja a `~2.1 V`. Con `220 Ω` pasan solo `5.4 mA` seguros para que brille fuerte sin quemarse:
     $$I = \frac{3.3\text{ V} - 2.1\text{ V}}{220\,\Omega} \approx 5.45\text{ mA}$$
   - **¿Cuál pata del LED es cuál?** La **pata LARGA** es el positivo (`Ánodo +`, va a la resistencia) y la **pata CORTA** (lado plano del plástico) es el negativo (`Cátodo -`, va a `GND`).
   - *(Tip: Si quieres el armado mínimo absoluto, tu placa ESP32 ya trae un LED integrado en `GPIO 2` con su propia resistencia soldada en la placa).*
3. **Botón Superior "Repetir Último Cobro" (`GPIO 19`) → `0 resistencias externas`:**
   - Igual que las bocinas de Paytm y Alipay, permite al comerciante volver a escuchar el último pago sin sacar el celular. El chip ESP32 activa su resistencia interna de `~45 kΩ` por software (`pinMode(19, INPUT_PULLUP)`): solo conectas una pata del botón a `GPIO 19` y la otra pata a `GND`.

---

## 2. Mapa Exacto de Pines (ESP32 DevKit V1 — 30 Pines)

### A. Voz Real de Alta Potencia (`MAX98357A` + Bocina `4Ω 3W`) — Los 5 cables esenciales
| Cable | Pin en ESP32 | Pin en MAX98357A | ¿Lleva resistencia? | Función |
| :--- | :--- | :--- | :--- | :--- |
| 🔴 Rojo | `VIN` (`5V`) | `VIN` | **No** | Energía de 5V directa desde el puerto USB |
| ⚫ Negro | `GND` | `GND` | **No** | Tierra común del circuito |
| 🟡 Amarillo | `GPIO 25` (`D25`) | `LRC` (`WS`) | **No** | Reloj de canal de audio digital I2S |
| 🔵 Azul | `GPIO 26` (`D26`) | `BCLK` (`SCK`) | **No** | Reloj de bits de audio digital I2S |
| 🟢 Verde | `GPIO 27` (`D27`) | `DIN` (`SD`) | **No** | Datos digitales de la voz en español |
| *(Tornillos)* | *(Bornera MAX98357A)* | `+` y `-` a Bocina `4Ω 3W` | **No** | Atornillar cable rojo en `+` y negro en `-` |

### B. Controles Estilo Soundbox India/China (LED + Botón Repetir)
| Componente | Pin en ESP32 | Conexión hacia componente | ¿Lleva resistencia? |
| :--- | :--- | :--- | :--- |
| **LED Verde "¡SÍ PAGÓ!"** | `GPIO 4` (`D4`) | `D4` → **Resistencia `220 Ω`** → Pata larga (`+`) del LED; Pata corta (`-`) → `GND` | **SÍ (`220 Ω`)** |
| **Botón "Repetir Cobro"** | `GPIO 19` (`D19`) | `D19` → Pata 1 del botón; Pata 2 → `GND` | **No** (`INPUT_PULLUP` interno) |
| **Timbre Simulador Wokwi** | `GPIO 18` (`D18`) | *(Solo en simulador Wokwi)* `D18` → `+` Buzzer; `-` → `GND` | **No** |

---

## 3. Comandos Listos en este IDE

### Para compilar el Simulador (`[env:wokwi]`):
```bash
cd firmware/esp32-soundbox
../../.venv-pio/bin/pio run -e wokwi
```

### Cuando conectes el ESP32 físico por USB a tu MacBook (`[env:esp32dev]`):
1. Pon el nombre y contraseña del Wi-Fi / Hotspot de tu celular en `firmware/esp32-soundbox/secrets.h`.
2. Ejecuta:
```bash
cd firmware/esp32-soundbox
../../.venv-pio/bin/pio run -e esp32dev -t uploadfs
../../.venv-pio/bin/pio run -e esp32dev -t upload
../../.venv-pio/bin/pio device monitor
```
