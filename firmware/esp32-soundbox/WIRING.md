# Guía Paso a Paso de Cableado y Resistencias — Soundbox CoDi MX (Principiantes)

> **Regla de oro antes de empezar:** Desconecta el cable USB del ESP32 mientras conectas los cables. Cuando termines de revisar los colores, conecta el USB al Power Bank o a tu MacBook.

---

## 1. ¿Dónde necesito resistencias y dónde NO? (Las 3 Reglas)

Si nunca has armado un circuito, esta es la duda más importante. En esta maqueta se cumplen **3 casos reales**:

1. **Módulo de Voz `MAX98357A` + Bocina `4Ω 3W` → `0 resistencias externas`:**
   - La plaquita morada/negra del `MAX98357A` **ya trae soldadas de fábrica todas sus resistencias internas**. Sus 5 pines se conectan directo al ESP32 con cables Dupont Hembra-Hembra (sin protoboard y sin cautín).
2. **LED Verde Externo de 5 mm (`GPIO 4`) → `SÍ lleva 1 resistencia de 220 Ω`:**
   - Código de bandas de colores de la resistencia: **Rojo – Rojo – Café – Dorado** (`220 Ω`, aunque una de `330 Ω` Naranja-Naranja-Café-Dorado también sirve perfecto).
   - **¿Por qué es obligatoria?** El pin `GPIO 4` entrega `3.3 V` y un LED verde trabaja a `~2.1 V`. Sin la resistencia se quemaría el LED; con `220 Ω` pasan solo `5.4 mA` seguros:
     $$I = \frac{3.3\text{ V} - 2.1\text{ V}}{220\,\Omega} \approx 5.45\text{ mA}$$
   - **¿Cuál pata del LED es cuál?** La **pata LARGA** es el positivo (`Ánodo +`, va a la resistencia) y la **pata CORTA** (lado plano del plástico) es el negativo (`Cátodo -`, va a `GND`).
   - *(Tip: Si no quieres poner un LED externo, tu placa ESP32 ya trae un LED integrado en `GPIO 2` con su propia resistencia en la placa).*
3. **Botón Físico "Repetir Último Cobro" (`GPIO 19`) → `0 resistencias externas`:**
   - El chip ESP32 tiene resistencias internas de `~45 kΩ` que activamos por código (`pinMode(19, INPUT_PULLUP)`). Solo conectas una pata del botón a `GPIO 19` y la otra pata a `GND`.

---

## 2. Mapa Exacto de Pines (ESP32 DevKit V1 — 30 Pines)

### A. Voz Real de Alta Potencia (`MAX98357A` + Bocina `4Ω 3W`) — Básico obligatorio
| Cable | Pin en ESP32 | Pin en MAX98357A | ¿Lleva resistencia? | Función |
| :--- | :--- | :--- | :--- | :--- |
| 🔴 Rojo | `VIN` (`5V`) | `VIN` | **No** | Energía de 5V directa desde el puerto USB |
| ⚫ Negro | `GND` | `GND` | **No** | Tierra común del circuito |
| 🟡 Amarillo | `GPIO 25` (`D25`) | `LRC` (`WS`) | **No** | Reloj de canal de audio digital I2S |
| 🔵 Azul | `GPIO 26` (`D26`) | `BCLK` (`SCK`) | **No** | Reloj de bits de audio digital I2S |
| 🟢 Verde | `GPIO 27` (`D27`) | `DIN` (`SD`) | **No** | Datos digitales de la voz en español |
| *(Tornillos)* | *(Bornera MAX98357A)* | `+` y `-` a Bocina `4Ω 3W` | **No** | Atornillar cable rojo en `+` y negro en `-` |

### B. Accesorios Visuales / Maqueta Completa (Simulador Wokwi y Opcionales en Físico)
| Componente | Pin en ESP32 | Conexión hacia componente | ¿Lleva resistencia? |
| :--- | :--- | :--- | :--- |
| **LED Verde "¡SÍ PAGÓ!"** | `GPIO 4` (`D4`) | `D4` → **Resistencia `220 Ω`** → Pata larga (`+`) del LED; Pata corta (`-`) → `GND` | **SÍ (`220 Ω`)** |
| **Timbre Piezo Buzzer** | `GPIO 18` (`D18`) | `D18` → Pin `+` del Buzzer; Pin `-` → `GND` | **No** |
| **Botón "Repetir Cobro"** | `GPIO 19` (`D19`) | `D19` → Pata 1 del botón; Pata 2 → `GND` | **No** (`INPUT_PULLUP` interno) |
| **Pantalla OLED 0.96" I2C** | `3V3`, `GND`, `D21`, `D22` | `3V3`→`VCC`, `GND`→`GND`, `D21`→`SDA`, `D22`→`SCL` | **No** (ya integradas en OLED) |

---

## 3. Comandos Listos en este IDE

### Para compilar el Simulador (`[env:wokwi]`):
```bash
cd firmware/esp32-soundbox
../../.venv-pio/bin/pio run -e wokwi
```
Luego abre `diagram.json` con la extensión **Wokwi Simulator** en este IDE o usa la Maqueta Interactiva integrada.

### Cuando conectes el ESP32 físico por USB a tu MacBook (`[env:esp32dev]`):
1. Pon el nombre y contraseña del Wi-Fi / Hotspot de tu celular en `firmware/esp32-soundbox/secrets.h`.
2. Ejecuta:
```bash
cd firmware/esp32-soundbox
../../.venv-pio/bin/pio run -e esp32dev -t uploadfs
../../.venv-pio/bin/pio run -e esp32dev -t upload
../../.venv-pio/bin/pio device monitor
```
