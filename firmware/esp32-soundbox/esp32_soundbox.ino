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
  if (LittleFS.exists("/chime.wav")) {
    pendingAudioUrl = audioUrl;
    playPendingTtsAfterChime = audioUrl.length() > 0;
    audio.connecttoFS(LittleFS, "/chime.wav");
  } else if (audioUrl.length() > 0) {
    audio.connecttohost(audioUrl.c_str());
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
  audio.setVolume(18); // 0..21 — volumen alto para calle/mercado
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
