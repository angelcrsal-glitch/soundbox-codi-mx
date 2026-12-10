# Guía de Cableado — Soundbox CoDi® (Diseño Final sin LEDs ni Resistencias)

> **Diseño minimalista inspirado en Paytm / PhonePe (India) y Alipay (China):** Sin pantalla OLED y **sin LEDs ni resistencias externas** (cero piezas frágiles). Funciona 100 % con **Voz en Español + Amplificador I2S `MAX98357A` + Bocina `8 Ω 1.5 W` + Portal Wi-Fi `Soundbox-Setup`**.
>
> **Regla de oro:** Desconecta el cable USB del ESP32 mientras conectas los cables. Al terminar, conecta el USB a tu cargador de pared o Power Bank.

---

## 1. Arquitectura de Hardware (5 cables directos, 0 resistencias externas)

La placa del amplificador digital **`MAX98357A`** ya integra internamente sus resistencias y filtros I2S. Sus 5 pines se conectan directo al **ESP32 DevKit V1 (30 pines)** —sin protoboard y sin resistencias adicionales:

| Cable | Pin en ESP32 | Pin en MAX98357A | ¿Lleva resistencia? | Función |
| :--- | :--- | :--- | :--- | :--- |
| 🔴 Rojo | `VIN` (`5V`) | `VIN` | **No** | Alimentación de `5 V` directa desde el USB |
| ⚫ Negro | `GND` | `GND` | **No** | Tierra común del circuito |
| 🟡 Amarillo | `GPIO 25` (`D25`) | `LRC` (`WS`) | **No** | Reloj de canal de audio digital I2S |
| 🔵 Azul | `GPIO 26` (`D26`) | `BCLK` (`SCK`) | **No** | Reloj de bits de audio digital I2S |
| 🟢 Verde | `GPIO 27` (`D27`) | `DIN` (`SD`) | **No** | Datos digitales de voz y timbre |
| *(Bornera)* | *(Salida MAX98357A)* | `+` y `-` a Bocina `8 Ω 1.5 W` | **No** | Conexión directa a las terminales de la bocina |

---

## 2. Control y Conexión sin Botones Externos

* **Conexión Wi-Fi automática (`Soundbox-Setup`):** Si la Soundbox enciende en una ubicación nueva donde no existe el Wi-Fi anterior, abre automáticamente la red abierta **`Soundbox-Setup`** (`192.168.4.1`) para elegir el Wi-Fi del negocio desde el celular.
* **Triple Encendido Rápido (sin abrir la carcasa):** Conectar y desconectar el cable USB **3 veces seguidas** (intervalos de 2–3 s) borra la sesión actual y abre **`Soundbox-Setup`** para cambiar de Wi-Fi o conectar un Hotspot.
* **Botón opcional "Repetir último cobro" (`GPIO 19`):** Si se agrega un pulsador momentáneo entre `GPIO 19` y `GND`, usa `INPUT_PULLUP` interno (`0` resistencias externas).

---

## 3. Comandos de Compilación y Carga (`PlatformIO`)

```bash
cd firmware/esp32-soundbox
# 1. Subir audios locales (/chime.wav y /connected.mp3) a LittleFS
../../.venv-pio/bin/pio run -e esp32dev -t uploadfs --upload-port /dev/cu.usbserial-0001

# 2. Compilar y subir firmware de producción al ESP32
../../.venv-pio/bin/pio run -e esp32dev -t upload --upload-port /dev/cu.usbserial-0001
```
