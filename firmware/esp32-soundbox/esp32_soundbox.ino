/*
 * ============================================================================
 * Soundbox CoDi MX — Firmware Unificado (Estilo Paytm/PhonePe India & Alipay China)
 * Plan Maestro Hackatón México 2026 (V5) — SIN PANTALLA OLED (100% Voz + LED + Botón)
 *
 * MAPA COMPLETO DE PINES Y RESISTENCIAS:
 *
 * A) MÓDULO DE VOZ REAL MAX98357A (5 cables directos, 0 resistencias externas):
 *    • ESP32 VIN (5V)  ---> MAX98357A VIN   (Rojo: corriente 5V del USB)
 *    • ESP32 GND       ---> MAX98357A GND   (Negro: tierra común)
 *    • ESP32 GPIO 25   ---> MAX98357A LRC   (Amarillo: reloj canal izq/der)
 *    • ESP32 GPIO 26   ---> MAX98357A BCLK  (Azul: reloj de bits I2S)
 *    • ESP32 GPIO 27   ---> MAX98357A DIN   (Verde: datos digitales de voz)
 *
 * B) INDICADOR LUMINOSO "¡SÍ PAGÓ!":
 *    • ESP32 GPIO 2    ---> LED integrado en placa (ya trae resistencia interna)
 *    • ESP32 GPIO 4    ---> Resistencia 220 Ω (Rojo-Rojo-Café-Oro) ---> Pata larga (+) LED Verde
 *                           Pata corta (-) LED Verde ---> ESP32 GND
 *
 * C) BOTÓN SUPERIOR "REPETIR ÚLTIMO COBRO" (Estándar Soundbox India/China):
 *    • ESP32 GPIO 19   ---> Botón táctil a GND (usa INPUT_PULLUP interno de 45 kΩ, 0 resistencias)
 *
 * D) RESPALDO SOLO PARA SIMULADOR WOKWI:
 *    • ESP32 GPIO 18   ---> Piezo Buzzer (+) y (-) a GND (para oír el timbre en Wokwi)
 * ============================================================================
 */

#include <Arduino.h>
#include <WiFi.h>
#include <esp_wifi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

#ifndef WOKWI_SIMULATION
#include <LittleFS.h>
#include <HTTPClient.h>
#include "Audio.h"
#endif

#include "secrets.h"

// Pines I2S hacia MAX98357A (Voz real 3W en hardware físico)
#define I2S_LRC       25
#define I2S_BCLK      26
#define I2S_DOUT      27

// Pines de indicadores y botón físico estilo Soundbox India/China
#define LED_ONBOARD    2
#define LED_EXTERNAL   4   // Protegido con resistencia externa de 220 Ohm
#define BUZZER_PIN    18   // Timbre piezoeléctrico en simulador Wokwi
#define BTN_REPLAY    19   // Botón "Repetir último cobro" (INPUT_PULLUP interno)

WiFiClientSecure wifiClient;
PubSubClient mqttClient(wifiClient);

#ifndef WOKWI_SIMULATION
Audio audio;
String pendingAudioUrl = "";
bool playPendingTtsAfterChime = false;
bool fetchAndPlayTtsNow = false;
bool replayCachedTtsAfterChime = false;
bool playCachedTtsNow = false;
bool playingTtsSpeech = false;
#endif

String topicPaid = String(MQTT_TOPIC_PREFIX) + "/paid";
String topicStatus = String(MQTT_TOPIC_PREFIX) + "/status";

// Deduplicación circular de últimos 16 cobros liquidados
const int DEDUP_SIZE = 16;
String recentCharges[DEDUP_SIZE];
int dedupIndex = 0;

// Memoria del último cobro para el botón superior "Repetir" (GPIO 19)
double lastAmount = 0.0;
String lastSpokenText = "";
String lastAudioUrl = "";
String lastSellerName = "";
unsigned long lastButtonPress = 0;

unsigned long lastReconnectAttempt = 0;
unsigned long ledOffAt = 0;

bool alreadyAnnounced(const String &chargeId) {
  for (int i = 0; i < DEDUP_SIZE; i++) {
    if (recentCharges[i] == chargeId) return true;
  }
  return false;
}

void rememberCharge(const String &chargeId) {
  recentCharges[dedupIndex] = chargeId;
  dedupIndex = (dedupIndex + 1) % DEDUP_SIZE;
}

void playBuzzerChime() {
  // Acorde ascendente de caja registradora (Do6 -> Mi6 -> Sol6 -> Do7)
  const int notes[] = { 1047, 1319, 1568, 2093 };
  const int durations[] = { 80, 80, 90, 180 };
  for (int i = 0; i < 4; i++) {
    tone(BUZZER_PIN, notes[i], durations[i]);
    delay(durations[i] + 20);
  }
  noTone(BUZZER_PIN);
}

void triggerPaymentConfirmation(
    double amount,
    const String &spokenText,
    const String &audioUrl,
    const String &sellerName) {
  Serial.println("================================================");
  Serial.println("[Soundbox] ¡SÍ PAGÓ! Monto: $" + String(amount, 2) + " MXN (" + sellerName + ")");
  Serial.println("[Soundbox] Voz: " + spokenText);
  Serial.println("================================================");

  // Encender LED onboard (GPIO 2) + LED verde externo con resistencia 220Ω (GPIO 4)
  digitalWrite(LED_ONBOARD, HIGH);
  digitalWrite(LED_EXTERNAL, HIGH);
  ledOffAt = millis() + 4000;

#ifdef WOKWI_SIMULATION
  // En simulador Wokwi sonamos el timbre piezoeléctrico en GPIO 18
  playBuzzerChime();
#else
  // En ESP32 físico: respaldo sonoro instantáneo (<200ms) + voz española I2S (MAX98357A)
  fetchAndPlayTtsNow = false;
  playCachedTtsNow = false;
  playingTtsSpeech = false;
  if (LittleFS.exists("/chime.wav")) {
    pendingAudioUrl = audioUrl;
    playPendingTtsAfterChime = audioUrl.length() > 0 || replayCachedTtsAfterChime;
    audio.connecttoFS(LittleFS, "/chime.wav");
  } else if (audioUrl.length() > 0) {
    pendingAudioUrl = audioUrl;
    fetchAndPlayTtsNow = true;
  } else {
    playBuzzerChime();
  }
#endif
}

void onMqttMessage(char *topic, byte *payload, unsigned int length) {
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, payload, length);
  if (err) {
    Serial.print("[MQTT] Error parseando JSON: ");
    Serial.println(err.c_str());
    return;
  }

  String chargeId = doc["charge_id"] | "";
  double amount = doc["amount"] | 0.0;
  String spokenText = doc["spoken_text"] | "Pago recibido";
  String audioUrl = doc["audio_url"] | "";
  String sellerName = doc["seller_name"] | "Mostrador";

  if (chargeId.length() > 0 && alreadyAnnounced(chargeId)) {
    Serial.println("[MQTT] Cobro duplicado ignorado: " + chargeId);
    return;
  }

  if (chargeId.length() > 0) {
    rememberCharge(chargeId);
  }

  lastAmount = amount;
  lastSpokenText = spokenText;
  lastAudioUrl = audioUrl;
  lastSellerName = sellerName;
#ifndef WOKWI_SIMULATION
  replayCachedTtsAfterChime = false;
#endif

  triggerPaymentConfirmation(amount, spokenText, audioUrl, sellerName);
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false); // Crítico para Hotspot de iPhone (evita perder paquetes EAPOL WPA2/WPA3)

#ifdef WOKWI_SIMULATION
  Serial.print("[WiFi Simulador] Conectando a Wokwi-GUEST");
  WiFi.begin("Wokwi-GUEST", "", 6);
#else
  Serial.print("[WiFi] Conectando a \"");
  Serial.print(WIFI_SSID);
  Serial.print("\"");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
#endif

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 45) {
    delay(350);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("\n[WiFi] Conectado con exito! IP asignada: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.print("\n[WiFi] No enlazo (status=");
    Serial.print(WiFi.status());
    Serial.println("). Reintentando...");
  }
}

bool reconnectMqtt() {
  String clientId = "esp32-soundbox-" + String((uint32_t)ESP.getEfuseMac(), HEX);
  if (mqttClient.connect(
          clientId.c_str(),
          MQTT_USER,
          MQTT_PASS,
          topicStatus.c_str(),
          1,
          true,
          "{\"online\":false}")) {
    Serial.println("[MQTT] Conectado a Broker EMQX TLS (8883).");
    Serial.println("[MQTT] Escuchando pagos en: " + topicPaid);
    mqttClient.publish(topicStatus.c_str(), "{\"online\":true}", true);
    mqttClient.subscribe(topicPaid.c_str(), 1);
    return true;
  }
  Serial.print("[MQTT] Fallo conexion rc=");
  Serial.println(mqttClient.state());
  return false;
}

#ifndef WOKWI_SIMULATION
static inline int16_t boostAndSoftLimit(int16_t in, int mulNum, int mulDen) {
  int32_t x = ((int32_t)in * mulNum) / mulDen;
  // Compresión suave por encima de 24000 para máxima potencia sin chasquidos en bocina 1.5W
  if (x > 24000) x = 24000 + ((x - 24000) >> 2);
  else if (x < -24000) x = -24000 + ((x + 24000) >> 2);
  if (x > 32767) return 32767;
  if (x < -32768) return -32768;
  return (int16_t)x;
}

void audio_process_i2s(uint32_t *sample, bool *continueI2S) {
  *continueI2S = true;
  int16_t left  = (int16_t)((*sample >> 16) & 0xFFFF);
  int16_t right = (int16_t)(*sample & 0xFFFF);
  // Voz TTS: boost 3.0x (+9.5 dB) con soft-limiter; chime.wav: boost 1.5x (+3.5 dB)
  int mulNum = playingTtsSpeech ? 3 : 3;
  int mulDen = playingTtsSpeech ? 1 : 2;
  int16_t outL = boostAndSoftLimit(left, mulNum, mulDen);
  int16_t outR = boostAndSoftLimit(right, mulNum, mulDen);
  *sample = ((uint32_t)(uint16_t)outL << 16) | (uint16_t)outR;
}

void audio_info(const char *info) {
  Serial.print("[Audio] ");
  Serial.println(info);
}

void audio_eof_stream(const char *info) {
  Serial.print("[Audio Voz EOF] ");
  Serial.println(info);
}

// Descarga el MP3 TTS a LittleFS en un scope aislado para liberar TLS (~43KB) antes de decodificar MP3
bool downloadAndPlayTts(const String &url) {
  if (url.length() == 0) return false;
  Serial.println("[Audio Voz] Descargando TTS a memoria: " + url);
  bool ok = false;

  {
    WiFiClientSecure httpsClient;
    httpsClient.setInsecure();
    HTTPClient http;
    http.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);
    http.setTimeout(8000);
    const char *headerKeys[] = { "Content-Type" };
    http.collectHeaders(headerKeys, 1);

    if (http.begin(httpsClient, url)) {
      int code = http.GET();
      String ctype = http.header("Content-Type");
      Serial.printf("[Audio Voz] HTTP=%d Content-Type=%s\n", code, ctype.c_str());
      if (code == HTTP_CODE_OK && ctype.indexOf("audio") >= 0) {
        File f = LittleFS.open("/tts.mp3", FILE_WRITE);
        if (f) {
          int written = http.writeToStream(&f);
          f.close();
          Serial.printf("[Audio Voz] Guardados %d bytes en /tts.mp3\n", written);
          ok = written > 512;
        }
      }
      http.end();
    }
  } // <-- Aquí se destruye httpsClient y libera ~43 KB RAM antes de abrir MP3Decoder

  if (ok && LittleFS.exists("/tts.mp3")) {
    Serial.printf("[Audio Voz] Reproduciendo /tts.mp3 (heap libre=%u)\n", ESP.getFreeHeap());
    playingTtsSpeech = true;
    return audio.connecttoFS(LittleFS, "/tts.mp3");
  }
  Serial.println("[Audio Voz] No se pudo reproducir TTS remoto.");
  return false;
}

// Callback de ESP32-audioI2S al terminar archivo local -> dispara la voz TTS en loop()
void audio_eof_mp3(const char *info) {
  Serial.print("[Audio EOF] ");
  Serial.println(info);
  if (playPendingTtsAfterChime) {
    playPendingTtsAfterChime = false;
    if (replayCachedTtsAfterChime && LittleFS.exists("/tts.mp3")) {
      replayCachedTtsAfterChime = false;
      playCachedTtsNow = true;
    } else if (pendingAudioUrl.length() > 0) {
      fetchAndPlayTtsNow = true;
    }
  }
}
#endif

void setup() {
  Serial.begin(115200);
  pinMode(LED_ONBOARD, OUTPUT);
  pinMode(LED_EXTERNAL, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(BTN_REPLAY, INPUT_PULLUP); // Resistencia pull-up interna (~45 kΩ) activada

  digitalWrite(LED_ONBOARD, LOW);
  digitalWrite(LED_EXTERNAL, LOW);

  WiFi.onEvent([](WiFiEvent_t event, WiFiEventInfo_t info) {
    Serial.printf("\n[WiFi Evento] Desconectado reason=%d\n", info.wifi_sta_disconnected.reason);
  }, ARDUINO_EVENT_WIFI_STA_DISCONNECTED);

#ifndef WOKWI_SIMULATION
  if (!LittleFS.begin(true)) {
    Serial.println("[LittleFS] Error montando sistema de archivos.");
  } else {
    Serial.println("[LittleFS] Montado correctamente.");
  }
  audio.setPinout(I2S_BCLK, I2S_LRC, I2S_DOUT);
  audio.setVolume(21); // 21/21 = 100% escala completa I2S para bocina 8 Ohm 1.5W
#endif

  connectWiFi();

  wifiClient.setInsecure();
  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  mqttClient.setBufferSize(1024);
  mqttClient.setCallback(onMqttMessage);
}

void loop() {
#ifndef WOKWI_SIMULATION
  audio.loop();
  if (playCachedTtsNow) {
    playCachedTtsNow = false;
    playingTtsSpeech = true;
    audio.connecttoFS(LittleFS, "/tts.mp3");
  }
  if (fetchAndPlayTtsNow) {
    fetchAndPlayTtsNow = false;
    String nextUrl = pendingAudioUrl;
    pendingAudioUrl = "";
    downloadAndPlayTts(nextUrl);
  }
#endif

  if (ledOffAt > 0 && millis() > ledOffAt) {
    digitalWrite(LED_ONBOARD, LOW);
    digitalWrite(LED_EXTERNAL, LOW);
    ledOffAt = 0;
  }

  // Botón superior "Repetir último cobro" (GPIO 19 a GND, activo en LOW por INPUT_PULLUP)
  if (digitalRead(BTN_REPLAY) == LOW && millis() - lastButtonPress > 800) {
    lastButtonPress = millis();
    if (lastSpokenText.length() > 0) {
      Serial.println("[Botón GPIO 19] Repitiendo último cobro...");
#ifndef WOKWI_SIMULATION
      replayCachedTtsAfterChime = LittleFS.exists("/tts.mp3");
#endif
      triggerPaymentConfirmation(lastAmount, lastSpokenText, lastAudioUrl, lastSellerName);
    } else {
      Serial.println("[Botón GPIO 19] Aún no hay cobros registrados en este turno.");
      tone(BUZZER_PIN, 880, 90);
    }
  }

  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }

  if (WiFi.status() == WL_CONNECTED && !mqttClient.connected()) {
    unsigned long now = millis();
    if (now - lastReconnectAttempt > 4000) {
      lastReconnectAttempt = now;
      reconnectMqtt();
    }
  } else {
    mqttClient.loop();
  }
}
