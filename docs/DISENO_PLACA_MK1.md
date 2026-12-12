# Diseño de Placa — Klin Soundbox Mk.1

![Diseño de la placa Klin Soundbox Mk.1](klin-soundbox-mk1-board.svg)

Diseño minimalista inspirado en las Soundbox comerciales de India y China: **100 % voz en mostrador**, sin pantalla OLED, sin LEDs ni resistencias externas.

---

## Conexiones (5 cables directos)

| Cable | ESP32 DevKit V1 | Amplificador MAX98357A | Función |
| :--- | :--- | :--- | :--- |
| 🔴 Rojo | `VIN` (`5V`) | `VIN` | Alimentación directa desde USB / Power Bank |
| ⚫ Negro | `GND` | `GND` | Tierra común |
| 🟡 Amarillo | `GPIO 25` | `LRC` | Reloj de canal de audio digital I2S |
| 🔵 Azul | `GPIO 26` | `BCLK` | Reloj de bits de audio digital I2S |
| 🟢 Verde | `GPIO 27` | `DIN` | Datos digitales de voz y timbre I2S |
| *(Bornera)* | *(Salida amplificada)* | `+` y `-` → **Bocina `8 Ω / 1.5 W`** | Salida directa al altavoz |

---

## Lista de Materiales (BOM Mk.1)

1. **ESP32 DevKit V1 (30 pines):** conectividad Wi-Fi + suscripción cifrada `MQTT TLS (puerto 8883)` y decodificación de audio.
2. **Módulo amplificador digital I2S `MAX98357A`:** DAC + amplificador Clase D integrado (no requiere resistencias ni filtros externos).
3. **Bocina `8 Ω / 1.5 W`:** conectada directo a la bornera `[+]` / `[-]` del amplificador.
4. **Gabinete ABS perforado + cable USB `5 V`:** alimentación con eliminador de pared o Power Bank portátil.

---

## Operación sin Botones Físicos

* **Portal Wi-Fi automático (`Soundbox-Setup`):** si se enciende en una red desconocida o tras un reinicio por **triple encendido rápido USB**, abre la red de configuración para enlazar el Wi-Fi del negocio desde el celular.
* **Confirmación de enlace por voz:** al conectarse al servidor IoT, reproduce un timbre y anuncia automáticamente **"Soundbox conectada"**.
