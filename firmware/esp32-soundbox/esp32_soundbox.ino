/*
 * ============================================================================
 * Soundbox CoDi MX — Firmware Definitivo (Estilo Paytm/PhonePe India & Alipay China)
 * Portal Cautivo Soundbox-Setup (estilo Alexa) + Memoria NVS + Voz I2S + MQTT TLS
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
 * B) INDICADOR LUMINOSO "¡SÍ PAGÓ!" / ESTADO WIFI:
 *    • ESP32 GPIO 2    ---> LED integrado en placa (parpadea rápido en modo Soundbox-Setup)
 *    • ESP32 GPIO 4    ---> Resistencia 220 Ω ---> Pata larga (+) LED Verde
 *                           Pata corta (-) LED Verde ---> ESP32 GND
 *
 * C) BOTONES FÍSICOS:
 *    • ESP32 GPIO 19   ---> Botón táctil a GND ("Repetir último cobro", INPUT_PULLUP)
 *    • ESP32 GPIO 0    ---> Botón BOOT integrado (mantener 3 s para abrir Soundbox-Setup)
 *
 * D) RESPALDO SOLO PARA SIMULADOR WOKWI:
 *    • ESP32 GPIO 18   ---> Piezo Buzzer (+) y (-) a GND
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
#include <Preferences.h>
#include <WebServer.h>
#include <DNSServer.h>
#include "Audio.h"
#endif

#include "secrets.h"

// Pines I2S hacia MAX98357A (Voz real 3W en hardware físico)
#define I2S_LRC        25
#define I2S_BCLK       26
#define I2S_DOUT       27

// Pines de indicadores y botones físicos
#define LED_ONBOARD     2
#define LED_EXTERNAL    4   // Protegido con resistencia externa de 220 Ohm
#define BUZZER_PIN     18   // Timbre piezoeléctrico en simulador Wokwi
#define BTN_REPLAY     19   // Botón "Repetir último cobro" (INPUT_PULLUP interno)
#define BTN_WIFI_RESET  0   // Botón BOOT integrado (mantener 3 s -> Portal WiFi)

WiFiClientSecure wifiClient;
PubSubClient mqttClient(wifiClient);

#ifndef WOKWI_SIMULATION
Audio audio;
Preferences prefs;
WebServer *portalServer = nullptr;
DNSServer *dnsServer = nullptr;

String savedSsid = "";
String savedPass = "";
String savedTopicPrefix = MQTT_TOPIC_PREFIX;

bool setupPortalActive = false;
bool quickBootTriggered = false;
bool quickBootCleared = false;
bool remoteSetupRequested = false;
unsigned long setupPortalStartedAt = 0;
unsigned long lastBlinkAt = 0;
bool blinkState = false;
String scannedNetworkOptions = "";

String pendingAudioUrl = "";
bool playPendingTtsAfterChime = false;
bool fetchAndPlayTtsNow = false;
bool replayCachedTtsAfterChime = false;
bool playCachedTtsNow = false;
bool playingTtsSpeech = false;

unsigned long bootHoldStart = 0;
#endif

String topicPaid = String(MQTT_TOPIC_PREFIX) + "/paid";
String topicStatus = String(MQTT_TOPIC_PREFIX) + "/status";
String topicControl = String(MQTT_TOPIC_PREFIX) + "/control";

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

  digitalWrite(LED_ONBOARD, HIGH);
  digitalWrite(LED_EXTERNAL, HIGH);
  ledOffAt = millis() + 4000;

#ifdef WOKWI_SIMULATION
  playBuzzerChime();
#else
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
  String topicStr = String(topic);
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, payload, length);
  if (err) {
    Serial.print("[MQTT] Error parseando JSON: ");
    Serial.println(err.c_str());
    return;
  }

#ifndef WOKWI_SIMULATION
  if (topicStr == topicControl) {
    String action = doc["action"] | "";
    if (action == "setup") {
      Serial.println("[MQTT] Comando remoto recibido -> Abriendo Soundbox-Setup");
      remoteSetupRequested = true;
    }
    return;
  }
#endif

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

#ifndef WOKWI_SIMULATION
String htmlEscape(const String &raw) {
  String out = "";
  out.reserve(raw.length() + 12);
  for (size_t i = 0; i < raw.length(); i++) {
    char c = raw[i];
    if (c == '&') out += "&amp;";
    else if (c == '<') out += "&lt;";
    else if (c == '>') out += "&gt;";
    else if (c == '"') out += "&quot;";
    else if (c == '\'') out += "&#39;";
    else out += c;
  }
  return out;
}

String normalizeTopicPrefix(String input) {
  input.trim();
  if (input.length() == 0) {
    return String(MQTT_TOPIC_PREFIX);
  }
  while (input.endsWith("/")) {
    input.remove(input.length() - 1);
  }
  if (input.indexOf('/') < 0) {
    return String("soundbox/") + input;
  }
  return input;
}

void updateMqttTopics(const String &prefix) {
  topicPaid = prefix + "/paid";
  topicStatus = prefix + "/status";
  topicControl = prefix + "/control";
}

void loadWifiConfigFromNvs() {
  prefs.begin("soundbox", false);
  savedSsid = prefs.getString("ssid", "");
  savedPass = prefs.getString("pass", "");
  savedTopicPrefix = String(MQTT_TOPIC_PREFIX);

  int quickBoots = prefs.getInt("quick_boots", 0) + 1;
  if (quickBoots >= 3) {
    quickBootTriggered = true;
    prefs.putInt("quick_boots", 0);
  } else {
    prefs.putInt("quick_boots", quickBoots);
  }
  prefs.end();

  updateMqttTopics(savedTopicPrefix);
  Serial.println("[NVS] Red guardada: " + (savedSsid.length() > 0 ? savedSsid : String("(ninguna)")));
  Serial.println("[NVS] Canal sincronizado: " + savedTopicPrefix);
  if (quickBootTriggered) {
    Serial.println("[NVS] Triple encendido detectado -> Iniciando Soundbox-Setup!");
  }
}

void saveWifiConfigToNvs(const String &ssid, const String &pass) {
  prefs.begin("soundbox", false);
  prefs.putString("ssid", ssid);
  prefs.putString("pass", pass);
  prefs.putInt("quick_boots", 0);
  prefs.end();
}

void scanNearbyNetworks() {
  Serial.println("[Soundbox-Setup] Escaneando redes Wi-Fi cercanas (2.4 GHz)...");
  WiFi.disconnect(false, false);
  delay(120);
  int count = WiFi.scanNetworks(false, false);
  scannedNetworkOptions = "";

  if (count <= 0) {
    Serial.println("[Soundbox-Setup] No se detectaron redes cercanas.");
    WiFi.scanDelete();
    return;
  }

  for (int i = 0; i < count; i++) {
    String netSsid = WiFi.SSID(i);
    if (netSsid.length() == 0) continue;

    // Evitar duplicados exactos en la lista
    String escaped = htmlEscape(netSsid);
    if (scannedNetworkOptions.indexOf("value=\"" + escaped + "\"") >= 0) continue;

    int rssi = WiFi.RSSI(i);
    int pct = constrain(2 * (rssi + 100), 5, 100);
    String lockTag = (WiFi.encryptionType(i) == WIFI_AUTH_OPEN) ? "Abierta" : "Segura";

    scannedNetworkOptions += "<option value=\"" + escaped + "\">" + escaped + " (" + String(pct) + "% · " + lockTag + ")</option>";
    Serial.printf("  • %s (%d dBm)\n", netSsid.c_str(), rssi);
  }
  WiFi.scanDelete();
}

String buildPortalPage() {
  String page = R"HTML(<!DOCTYPE html>
<html lang="es-MX">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<title>Conectar Soundbox CoDi®</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",Roboto,sans-serif}
  body{background:#F7F8FA;color:#0F172A;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:18px}
  .card{background:#fff;border:1px solid #EAECF0;border-radius:26px;padding:24px 20px;width:100%;max-width:400px;box-shadow:0 12px 32px rgba(15,23,42,.08)}
  .badge{display:inline-flex;align-items:center;gap:6px;background:#EEF2FF;color:#4F46E5;padding:5px 12px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;margin-bottom:12px}
  h1{font-size:22px;font-weight:900;letter-spacing:-.02em;margin-bottom:6px}
  .sub{font-size:13px;color:#64748B;line-height:1.45;margin-bottom:18px}
  label{display:block;font-size:12px;font-weight:800;color:#334155;margin-bottom:12px}
  select,input{width:100%;margin-top:5px;padding:12px 13px;border:1.5px solid #CBD5E1;border-radius:14px;font-size:14px;font-weight:600;color:#0F172A;background:#F8FAFC;outline:none}
  select:focus,input:focus{border-color:#4F46E5;background:#fff}
  .btn{width:100%;margin-top:8px;padding:14px;border:none;border-radius:999px;background:linear-gradient(135deg,#4F46E5,#6366F1);color:#fff;font-size:15px;font-weight:800;cursor:pointer;box-shadow:0 8px 20px rgba(79,70,229,.25)}
  .btn-sec{display:block;width:100%;margin-top:10px;padding:11px;border:1px solid #CBD5E1;border-radius:999px;background:#fff;color:#475569;font-size:13px;font-weight:700;text-align:center;text-decoration:none}
  .hint{font-size:11px;color:#94A3B8;text-align:center;margin-top:14px;line-height:1.4}
</style>
</head>
<body>
  <div class="card">
    <span class="badge">CoDi® · Soundbox</span>
    <h1>Conecta tu Soundbox al Wi-Fi</h1>
    <p class="sub">Elige el Wi-Fi de tu negocio o el Hotspot de tu celular y escribe la contraseña.</p>
    <form method="POST" action="/save">
      <label>Red Wi-Fi cercana
        <select name="ssid" id="ssid">
)HTML";

  if (scannedNetworkOptions.length() > 0) {
    page += scannedNetworkOptions;
  } else {
    page += "<option value=\"\">No aparecieron redes — escríbela abajo</option>";
  }

  page += R"HTML(
        </select>
      </label>
      <label>O escribe el nombre de tu Wi-Fi (opcional)
        <input type="text" name="custom_ssid" placeholder="Solo si no aparece en la lista">
      </label>
      <label>Contraseña del Wi-Fi
        <input type="password" name="password" placeholder="Escribe la contraseña">
      </label>
      <button type="submit" class="btn">Conectar Soundbox</button>
    </form>
    <a href="/rescan" class="btn-sec">Buscar redes de nuevo</a>
    <p class="hint">Compatible con Wi-Fi 2.4 GHz y Hotspot de iPhone (Maximizar compatibilidad).</p>
  </div>
</body>
</html>)HTML";

  return page;
}

void handlePortalRoot() {
  portalServer->send(200, "text/html; charset=utf-8", buildPortalPage());
}

void handlePortalRescan() {
  scanNearbyNetworks();
  portalServer->sendHeader("Location", "/", true);
  portalServer->send(302, "text/plain", "");
}

void handlePortalSave() {
  String chosenSsid = portalServer->arg("custom_ssid");
  chosenSsid.trim();
  if (chosenSsid.length() == 0) {
    chosenSsid = portalServer->arg("ssid");
    chosenSsid.trim();
  }
  String chosenPass = portalServer->arg("password");

  if (chosenSsid.length() == 0) {
    portalServer->send(400, "text/html; charset=utf-8",
      "<html><body style='font-family:sans-serif;text-align:center;padding:40px'><h2>Falta elegir una red Wi-Fi</h2><a href='/'>Volver</a></body></html>");
    return;
  }

  saveWifiConfigToNvs(chosenSsid, chosenPass);

  String okHtml = R"HTML(<!DOCTYPE html><html lang="es-MX"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font-family:-apple-system,sans-serif;background:#ECFDF5;color:#065F46;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;text-align:center}.box{background:#fff;border-radius:24px;padding:28px 22px;max-width:360px;box-shadow:0 12px 28px rgba(4,120,87,.12)}h1{font-size:22px;color:#047857;margin-bottom:8px}p{font-size:14px;color:#334155;line-height:1.5}</style></head><body><div class="box"><h1>¡Listo!</h1><p>Tu Soundbox guardó el Wi-Fi <strong>)HTML";
  okHtml += htmlEscape(chosenSsid);
  okHtml += R"HTML(</strong> y se está conectando ahora mismo.<br><br>Ya puedes cerrar esta ventana.</p></div></body></html>)HTML";

  portalServer->send(200, "text/html; charset=utf-8", okHtml);
  Serial.println("[Soundbox-Setup] Guardado Wi-Fi \"" + chosenSsid + "\" en NVS. Reiniciando...");
  delay(1400);
  ESP.restart();
}

void startSetupPortal() {
  if (setupPortalActive) return;

  mqttClient.disconnect();
  WiFi.disconnect(false, false);
  delay(150);
  WiFi.mode(WIFI_AP_STA);
  scanNearbyNetworks();

  IPAddress apIP(192, 168, 4, 1);
  WiFi.softAPConfig(apIP, apIP, IPAddress(255, 255, 255, 0));
  WiFi.softAP("Soundbox-Setup"); // Red abierta estilo Alexa para configurar desde celular

  dnsServer = new DNSServer();
  dnsServer->setErrorReplyCode(DNSReplyCode::NoError);
  dnsServer->start(53, "*", apIP);

  portalServer = new WebServer(80);
  portalServer->on("/", HTTP_GET, handlePortalRoot);
  portalServer->on("/rescan", HTTP_GET, handlePortalRescan);
  portalServer->on("/save", HTTP_POST, handlePortalSave);
  // Rutas estándar de detección de portal cautivo (Android, iOS, Windows)
  portalServer->on("/generate_204", HTTP_GET, handlePortalRoot);
  portalServer->on("/gen_204", HTTP_GET, handlePortalRoot);
  portalServer->on("/hotspot-detect.html", HTTP_GET, handlePortalRoot);
  portalServer->on("/library/test/success.html", HTTP_GET, handlePortalRoot);
  portalServer->on("/connecttest.txt", HTTP_GET, handlePortalRoot);
  portalServer->on("/ncsi.txt", HTTP_GET, handlePortalRoot);
  portalServer->on("/fwlink", HTTP_GET, handlePortalRoot);
  portalServer->onNotFound(handlePortalRoot);
  portalServer->begin();

  setupPortalActive = true;
  setupPortalStartedAt = millis();

  Serial.println("================================================");
  Serial.println("[Soundbox-Setup] MODO CONFIGURACIÓN ACTIVO");
  Serial.println("1. Abre el Wi-Fi de tu celular");
  Serial.println("2. Toca la red: Soundbox-Setup");
  Serial.println("3. Si no abre sola, entra a: http://192.168.4.1");
  Serial.println("================================================");
}
#endif

bool tryConnectCredentials(const String &ssid, const String &pass, int maxAttempts) {
  if (ssid.length() == 0) return false;
  Serial.print("[WiFi] Conectando a \"");
  Serial.print(ssid);
  Serial.print("\"");
  WiFi.begin(ssid.c_str(), pass.c_str());

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < maxAttempts) {
    delay(350);
    Serial.print(".");
    attempts++;
  }
  Serial.println();
  return WiFi.status() == WL_CONNECTED;
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false); // Crítico para Hotspot de iPhone

#ifdef WOKWI_SIMULATION
  Serial.print("[WiFi Simulador] Conectando a Wokwi-GUEST");
  WiFi.begin("Wokwi-GUEST", "", 6);
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 45) {
    delay(350);
    Serial.print(".");
    attempts++;
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("\n[WiFi] Conectado con exito! IP asignada: ");
    Serial.println(WiFi.localIP());
  }
#else
  if (quickBootTriggered) {
    quickBootTriggered = false;
    startSetupPortal();
    return;
  }

  // 1) Intentar primero con la red guardada en memoria NVS
  if (savedSsid.length() > 0) {
    if (tryConnectCredentials(savedSsid, savedPass, 34)) { // ~12 s
      Serial.print("[WiFi] Conectado desde NVS! IP: ");
      Serial.println(WiFi.localIP());
      return;
    }
  } else if (String(WIFI_SSID).length() > 0) {
    // 2) Primer arranque sin NVS: intentar con secrets.h brevemente (~8 s)
    if (tryConnectCredentials(String(WIFI_SSID), String(WIFI_PASSWORD), 24)) {
      Serial.print("[WiFi] Conectado con secrets.h! IP: ");
      Serial.println(WiFi.localIP());
      return;
    }
  }

  // 3) Si no pudo conectarse (cambio de domicilio / primera vez), levantar Soundbox-Setup
  Serial.println("[WiFi] No se pudo enlazar a la red anterior. Iniciando Soundbox-Setup...");
  startSetupPortal();
#endif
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
    mqttClient.subscribe(topicControl.c_str(), 1);
    return true;
  }
  Serial.print("[MQTT] Fallo conexion rc=");
  Serial.println(mqttClient.state());
  return false;
}

#ifndef WOKWI_SIMULATION
static inline int16_t boostAndSoftLimit(int16_t in, int mulNum, int mulDen) {
  int32_t x = ((int32_t)in * mulNum) / mulDen;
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
  }

  if (ok && LittleFS.exists("/tts.mp3")) {
    Serial.printf("[Audio Voz] Reproduciendo /tts.mp3 (heap libre=%u)\n", ESP.getFreeHeap());
    playingTtsSpeech = true;
    return audio.connecttoFS(LittleFS, "/tts.mp3");
  }
  Serial.println("[Audio Voz] No se pudo reproducir TTS remoto.");
  return false;
}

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
  delay(200);
  pinMode(LED_ONBOARD, OUTPUT);
  pinMode(LED_EXTERNAL, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(BTN_REPLAY, INPUT_PULLUP);
  pinMode(BTN_WIFI_RESET, INPUT_PULLUP);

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
  audio.setVolume(21);
  loadWifiConfigFromNvs();
#endif

  connectWiFi();

  wifiClient.setInsecure();
  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  mqttClient.setBufferSize(1024);
  mqttClient.setCallback(onMqttMessage);
}

void loop() {
#ifndef WOKWI_SIMULATION
  if (!quickBootCleared && millis() > 6000) {
    quickBootCleared = true;
    prefs.begin("soundbox", false);
    prefs.putInt("quick_boots", 0);
    prefs.end();
  }

  if (remoteSetupRequested) {
    remoteSetupRequested = false;
    startSetupPortal();
    return;
  }

  // Si está activo el portal cautivo Soundbox-Setup
  if (setupPortalActive) {
    if (dnsServer) dnsServer->processNextRequest();
    if (portalServer) portalServer->handleClient();

    if (millis() - lastBlinkAt > 250) {
      lastBlinkAt = millis();
      blinkState = !blinkState;
      digitalWrite(LED_ONBOARD, blinkState ? HIGH : LOW);
    }

    // Si pasan 5 min sin configurar y ya había una red guardada, reintentar tras corte de luz
    if (savedSsid.length() > 0 && millis() - setupPortalStartedAt > 300000UL) {
      Serial.println("[Soundbox-Setup] Tiempo agotado; reiniciando para reintentar Wi-Fi...");
      ESP.restart();
    }
    return;
  }

  // Mantener botón BOOT (GPIO 0) 3 segundos -> abrir portal Soundbox-Setup para cambiar de Wi-Fi
  if (digitalRead(BTN_WIFI_RESET) == LOW) {
    if (bootHoldStart == 0) {
      bootHoldStart = millis();
    } else if (millis() - bootHoldStart >= 3000) {
      bootHoldStart = 0;
      Serial.println("[Botón BOOT] Abriendo portal Soundbox-Setup para cambiar de Wi-Fi...");
      startSetupPortal();
      return;
    }
  } else {
    bootHoldStart = 0;
  }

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

  // Botón superior "Repetir último cobro" (GPIO 19 a GND)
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
    return;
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
