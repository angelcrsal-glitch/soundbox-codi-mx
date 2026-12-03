import fs from "node:fs";
import path from "node:path";

/**
 * Genera un archivo WAV PCM 16-bit 16kHz mono con un doble tono de caja registradora
 * ("ding-ding") para almacenarlo en LittleFS de la ESP32 (/chime.wav).
 */
const outDir = path.join(process.cwd(), "firmware", "esp32-soundbox", "data");
const outFile = path.join(outDir, "chime.wav");

const sampleRate = 16000;
const durationSeconds = 1.4;
const numSamples = Math.floor(sampleRate * durationSeconds);
const dataSize = numSamples * 2; // 16-bit mono = 2 bytes por muestra

const buffer = Buffer.alloc(44 + dataSize);

// Cabecera RIFF / WAVE
buffer.write("RIFF", 0);
buffer.writeUInt32LE(36 + dataSize, 4);
buffer.write("WAVE", 8);
buffer.write("fmt ", 12);
buffer.writeUInt32LE(16, 16); // Subchunk1Size (PCM)
buffer.writeUInt16LE(1, 20);  // AudioFormat (1 = PCM)
buffer.writeUInt16LE(1, 22);  // NumChannels (1 = Mono)
buffer.writeUInt32LE(sampleRate, 24);
buffer.writeUInt32LE(sampleRate * 2, 28); // ByteRate
buffer.writeUInt16LE(2, 32);  // BlockAlign
buffer.writeUInt16LE(16, 34); // BitsPerSample
buffer.write("data", 36);
buffer.writeUInt32LE(dataSize, 40);

function chimeEnvelope(t, startTime, freq) {
  if (t < startTime) return 0;
  const local = t - startTime;
  const attack = Math.min(1, local / 0.008);
  const decay = Math.exp(-local * 5.2);
  const fundamental = Math.sin(2 * Math.PI * freq * local);
  const harmonic = 0.35 * Math.sin(2 * Math.PI * (freq * 2) * local);
  return attack * decay * (fundamental + harmonic);
}

for (let i = 0; i < numSamples; i++) {
  const t = i / sampleRate;
  // Acorde brillante: Mi5 (659.25 Hz) seguido rápido de Si5 (987.77 Hz) y Mi6 (1318.51 Hz)
  const sample =
    0.55 * chimeEnvelope(t, 0.0, 987.77) +
    0.75 * chimeEnvelope(t, 0.14, 1318.51);
  const clamped = Math.max(-0.98, Math.min(0.98, sample));
  buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outFile, buffer);
console.log(`Generado ${outFile} (${buffer.length} bytes)`);
