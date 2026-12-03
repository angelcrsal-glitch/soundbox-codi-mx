/*
 * ============================================================================
 * Soundbox CoDi MX (ESP32 + MAX98357A + Bocina 4 Ohm 3W)
 * Plan Maestro Hackatón México 2026 (V5)
 *
 * Cableado directo (5 cables Dupont Hembra-Hembra):
 *   ESP32 VIN (5V)  ---> MAX98357A VIN
 *   ESP32 GND       ---> MAX98357A GND
 *   ESP32 GPIO 25   ---> MAX98357A LRC (WS)
 *   ESP32 GPIO 26   ---> MAX98357A BCLK (SCK)
 *   ESP32 GPIO 27   ---> MAX98357A DIN (SD)
 *   LED onboard GPIO 2 parpadea al confirmar cobro liquidado.
 * ============================================================================
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <LittleFS.h>
#include "Audio.h"
#include "secrets.h"

// Pines I2S hacia MAX98357A
#define I2S_LRC  25
#define I2S_BCLK 26
#define I2S_DOUT 27
#define LED_STATUS 2

WiFiClientSecure wifiClient;
PubSubClient mqttClient(wifiClient);
Audio audio;

String topicPaid = String(MQTT_TOPIC_PREFIX) + "/paid";
String topicStatus = String(MQTT_TOPIC_PREFIX) + "/status";

// Deduplicación circular de últimos 16 cobros anunciados
const int DEDUP_SIZE = 16;
String recentCharges[DEDUP_SIZE];
int dedupIndex = 0;

String pendingAudioUrl = "";
bool playPendingTtsAfterChime = false;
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

void triggerPaymentConfirmation(const String &spokenText, const String &audioUrl) {
  Serial.println("[Soundbox] Liquidación confirmada: " + spokenText);

  // Encender LED verde/onboard durante 3 segundos
  digitalWrite(LED_STATUS, HIGH);
  ledOffAt = millis() + 3000;

  // 1. Respaldo sonoro instantáneo desde LittleFS (< 200ms)
  if (LittleFS.exists("/chime.wav")) {
    pendingAudioUrl = audioUrl;
    playPendingTtsAfterChime = audioUrl.length() > 0;
    audio.connecttoFS(LittleFS, "/chime.wav");
  } else if (audioUrl.length() > 0) {
    // Si no se subió chime.wav, reproducir TTS directo
    audio.connecttohost(audioUrl.c_str());
  }
}

void onMqttMessage(char *topic, byte *payload, unsigned int length) {
  StaticJsonDocument<512> doc;
  DeserializationError err = deserializeJson(doc, payload, length);
  if (err) {
    Serial.print("[MQTT] Error parseando JSON: ");
    Serial.println(err.c_str());
    return;
  }

  String chargeId = doc["charge_id"] | "";
  String spokenText = doc["spoken_text"] | "Pago recibido";
  String audioUrl = doc["audio_url"] | "";

  if (chargeId.length() > 0 && alreadyAnnounced(chargeId)) {
    Serial.println("[MQTT] Cobro duplicado ignorado: " + chargeId);
    return;
  }

  if (chargeId.length() > 0) {
    rememberCharge(chargeId);
  }

  triggerPaymentConfirmation(spokenText, audioUrl);
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  Serial.print("[WiFi] Conectando a ");
  Serial.println(WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 30) {
    delay(300);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("\n[WiFi] Conectado. IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\n[WiFi] Reintentando en bucle...");
  }
}

bool reconnectMqtt() {
  String clientId = "esp32-soundbox-" + String((uint32_t)ESP.getEfuseMac(), HEX);
  // LWT para saber si la caja se desconectó del puesto
  if (mqttClient.connect(
          clientId.c_str(),
          MQTT_USER,
          MQTT_PASS,
          topicStatus.c_str(),
          1,
          true,
          "{\"online\":false}")) {
    Serial.println("[MQTT] Conectado a Broker TLS.");
    mqttClient.publish(topicStatus.c_str(), "{\"online\":true}", true);
    mqttClient.subscribe(topicPaid.c_str(), 1);
    return true;
  }
  Serial.print("[MQTT] Fallo conexión rc=");
  Serial.println(mqttClient.state());
  return false;
}

// Callback de ESP32-audioI2S al terminar el chime local -> dispara la voz TTS
void audio_eof_mp3(const char *info) {
  Serial.print("[Audio EOF] ");
  Serial.println(info);
  if (playPendingTtsAfterChime && pendingAudioUrl.length() > 0) {
    playPendingTtsAfterChime = false;
    String nextUrl = pendingAudioUrl;
    pendingAudioUrl = "";
    audio.connecttohost(nextUrl.c_str());
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_STATUS, OUTPUT);
  digitalWrite(LED_STATUS, LOW);

  if (!LittleFS.begin(true)) {
    Serial.println("[LittleFS] Error montando sistema de archivos.");
  } else {
    Serial.println("[LittleFS] Montado correctamente.");
  }

  // Configurar Audio I2S (MAX98357A)
  audio.setPinout(I2S_BCLK, I2S_LRC, I2S_DOUT);
  audio.setVolume(18); // 0..21 — volumen alto para calle/mercado

  connectWiFi();

  // Para hackathon (HiveMQ Cloud / EMQX). En producción cargar certificado raíz CA.
  wifiClient.setInsecure();
  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  mqttClient.setBufferSize(1024);
  mqttClient.setCallback(onMqttMessage);
}

void loop() {
  audio.loop();

  if (ledOffAt > 0 && millis() > ledOffAt) {
    digitalWrite(LED_STATUS, LOW);
    ledOffAt = 0;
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
