/*
 * ============================================================================
 * Soundbox CoDi MX — Firmware Unificado (Simulador Wokwi + ESP32 Físico)
 * Plan Maestro Hackatón México 2026 (V5)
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
 * C) EXTRAS DE LA MAQUETA / SIMULADOR (Opcionales en físico):
 *    • ESP32 GPIO 18   ---> Piezo Buzzer (+) y (-) a GND (0 resistencias)
 *    • ESP32 GPIO 19   ---> Botón "Repetir cobro" a GND (usa INPUT_PULLUP interno de 45 kΩ)
 *    • ESP32 GPIO 21   ---> Pantalla OLED SDA (trae pull-up de 4.7 kΩ en su módulo)
 *    • ESP32 GPIO 22   ---> Pantalla OLED SCL (alimentar OLED con 3V3 y GND)
 * ============================================================================
 */

#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

#ifndef WOKWI_SIMULATION
#include <LittleFS.h>
#include "Audio.h"
#endif

#include "secrets.h"

// Pines I2S hacia MAX98357A (Voz real en hardware físico)
#define I2S_LRC       25
#define I2S_BCLK      26
#define I2S_DOUT      27

// Pines de indicadores, botón y pantalla (Simulador + Físico)
#define LED_ONBOARD    2
#define LED_EXTERNAL   4   // Protegido con resistencia externa de 220 Ohm
#define BUZZER_PIN    18   // Timbre piezoeléctrico
#define BTN_REPLAY    19   // Usa INPUT_PULLUP interno (sin resistencia externa)
#define OLED_SDA      21
#define OLED_SCL      22

#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64

WiFiClientSecure wifiClient;
PubSubClient mqttClient(wifiClient);
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);
bool hasOled = false;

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

// Memoria del último cobro para el botón físico de "Repetir" (GPIO 19)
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

void renderOledStandby(const char *statusLine) {
  if (!hasOled) return;
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(1);
  display.setCursor(0, 0);
  display.println("SOUNDBOX CODI MX");
  display.drawLine(0, 11, 127, 11, SSD1306_WHITE);
  display.setCursor(0, 18);
  display.println(statusLine);
  display.setCursor(0, 34);
  display.println("Esperando cobro...");
  display.setCursor(0, 52);
  display.print("Topico: ");
  display.println(MQTT_TOPIC_PREFIX);
  display.display();
}

void renderOledPaid(double amount, const String &sellerName) {
  if (!hasOled) return;
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(1);
  display.setCursor(16, 0);
  display.println("PAGO CONFIRMADO");
  display.drawLine(0, 10, 127, 10, SSD1306_WHITE);

  display.setTextSize(2);
  display.setCursor(4, 18);
  display.print("$");
  display.println(String(amount, 2));

  display.setTextSize(1);
  display.setCursor(4, 42);
  display.println("SI PAGO (0% COMISION)");
  if (sellerName.length() > 0) {
    display.setCursor(4, 54);
    display.print("Caja: ");
    display.println(sellerName);
  }
  display.display();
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
  Serial.println("[Soundbox] ¡SÍ PAGÓ! Monto: $" + String(amount, 2) + " MXN");
  Serial.println("[Soundbox] Voz: " + spokenText);
  Serial.println("================================================");

  // Encender LED onboard (GPIO 2) + LED verde externo con resistencia 220Ω (GPIO 4)
  digitalWrite(LED_ONBOARD, HIGH);
  digitalWrite(LED_EXTERNAL, HIGH);
  ledOffAt = millis() + 4000;

  renderOledPaid(amount, sellerName);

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
  WiFi.mode(WIFI_STA);

#ifdef WOKWI_SIMULATION
  Serial.print("[WiFi Simulador] Conectando a Wokwi-GUEST");
  WiFi.begin("Wokwi-GUEST", "", 6);
#else
  Serial.print("[WiFi] Conectando a ");
  Serial.print(WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
#endif

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 30) {
    delay(300);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("\n[WiFi] Conectado. IP: ");
    Serial.println(WiFi.localIP());
    renderOledStandby("WiFi OK -> Conectando TLS");
  } else {
    Serial.println("\n[WiFi] Reintentando en bucle...");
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
    renderOledStandby("LISTA (MQTT TLS OK)");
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

  Wire.begin(OLED_SDA, OLED_SCL);
  if (display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    hasOled = true;
    renderOledStandby("Iniciando Soundbox...");
  }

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
    renderOledStandby("LISTA (MQTT TLS OK)");
  }

  // Botón físico "Repetir último cobro" (GPIO 19 a GND, activo en LOW por INPUT_PULLUP)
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
