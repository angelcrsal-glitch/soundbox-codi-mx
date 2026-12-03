import mqtt from "mqtt";
import type { SoundboxPaidMessage } from "./types";

function isPlaceholder(val?: string): boolean {
  return !val || val.startsWith("<") || val.includes("URL_MQTT");
}

export function getMqttTopicPrefix(): string {
  return process.env.MQTT_TOPIC_PREFIX || "soundbox/puesto01";
}

export function isMqttConfigured(): boolean {
  return !isPlaceholder(process.env.MQTT_BROKER_URL);
}

export interface MqttPublishResult {
  delivered: boolean;
  simulated: boolean;
  topic: string;
  error?: string;
}

/**
 * Publica evento de pago liquidado hacia la Soundbox ESP32 por MQTT TLS (8883).
 * Usa conexión efímera limpia compatible con funciones serverless en Vercel.
 */
export async function publishSoundboxPayment(
  payload: SoundboxPaidMessage
): Promise<MqttPublishResult> {
  const topic = `${getMqttTopicPrefix()}/paid`;

  if (!isMqttConfigured()) {
    console.info(
      `[mqtt:simulated] Publicado en ${topic}:`,
      JSON.stringify(payload)
    );
    return {
      delivered: false,
      simulated: true,
      topic,
    };
  }

  const brokerUrl = process.env.MQTT_BROKER_URL!;
  const username = process.env.MQTT_USERNAME;
  const password = process.env.MQTT_PASSWORD;

  return new Promise<MqttPublishResult>((resolve) => {
    const client = mqtt.connect(brokerUrl, {
      username: isPlaceholder(username) ? undefined : username,
      password: isPlaceholder(password) ? undefined : password,
      connectTimeout: 5000,
      reconnectPeriod: 0,
      clean: true,
      clientId: `soundbox-srv-${Date.now().toString(36)}`,
    });

    const timeout = setTimeout(() => {
      client.end(true);
      resolve({
        delivered: false,
        simulated: false,
        topic,
        error: "Timeout conectando al broker MQTT TLS",
      });
    }, 6000);

    client.on("connect", () => {
      client.publish(
        topic,
        JSON.stringify(payload),
        { qos: 1, retain: false },
        (err) => {
          clearTimeout(timeout);
          client.end(true);
          if (err) {
            resolve({
              delivered: false,
              simulated: false,
              topic,
              error: err.message,
            });
          } else {
            resolve({
              delivered: true,
              simulated: false,
              topic,
            });
          }
        }
      );
    });

    client.on("error", (err) => {
      clearTimeout(timeout);
      client.end(true);
      resolve({
        delivered: false,
        simulated: false,
        topic,
        error: err.message,
      });
    });
  });
}
