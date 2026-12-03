# Guía Rápida de Ensamble ESP32 Soundbox (5 Cables, Sin Soldadura)

## Lista de Materiales (BOM)
1. **ESP32 DevKit con pines soldados** (Wi-Fi + Bluetooth, USB-C).
2. **Amplificador Audio I2S MAX98357A** (3W Clase D).
3. **Bocina 4 Ω / 3W** conectada a la bornera atornillable `[+]` y `[-]`.
4. **5 Cables Dupont Hembra-Hembra**.
5. **Power Bank USB 5V/1A** (o cargador de pared) + Carcasa con carátula QR.

## Diagrama de Cableado Directo
| ESP32 DevKit | MAX98357A | Función |
| --- | --- | --- |
| `VIN (5V)` | `VIN` | Alimentación 5V desde USB / Power Bank |
| `GND` | `GND` | Tierra común |
| `GPIO 25` | `LRC` (WS) | Reloj Word Select I2S |
| `GPIO 26` | `BCLK` (SCK) | Reloj de Bits I2S |
| `GPIO 27` | `DIN` (SD) | Datos de Audio Digital I2S |
| *(Sin conectar)* | `GAIN` | 9dB por defecto (conectar a GND para 12dB) |

## Carga de Firmware y Audio LittleFS (PlatformIO)
1. Copia `secrets.h.example` como `secrets.h` y llena tu Wi-Fi/Hotspot y credenciales de HiveMQ Cloud / EMQX.
2. En la raíz del proyecto ejecuta `npm run generate:chime` para generar `data/chime.wav`.
3. Sube el sistema de archivos LittleFS al ESP32:
   ```bash
   cd firmware/esp32-soundbox
   pio run --target uploadfs
   pio run --target upload
   pio device monitor
   ```
