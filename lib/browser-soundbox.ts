"use client";

import { buildSoundboxPhrase } from "./spanish-amount";

function playChimeTone(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const ring = (freq: number, start: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.32, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + 0.38);
    };

    ring(987.77, 0);
    ring(1318.51, 0.14);
  } catch {
    // El navegador puede requerir interacción previa para AudioContext
  }
}

function speakOrFallbackAudio(text: string, amount?: number): void {
  if (typeof window === "undefined") return;

  if ("speechSynthesis" in window) {
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "es-MX";
      utterance.volume = 1;
      utterance.rate = 0.96;
      utterance.pitch = 1.02;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
      return;
    } catch {
      // Continuar con fallback MP3 del servidor
    }
  }

  if (typeof amount === "number" && amount > 0) {
    try {
      const audio = new Audio(
        `/api/v1/tts?amount=${encodeURIComponent(String(amount))}`
      );
      audio.play().catch(() => undefined);
    } catch {
      // Ignorar si la reproducción automática fue bloqueada
    }
  }
}

/**
 * Convierte al propio celular en la bocina de cobros (modo previo al armado del ESP32).
 */
export function announcePaymentOnPhone(amount: number): void {
  playChimeTone();
  const phrase = buildSoundboxPhrase(amount);
  setTimeout(() => {
    speakOrFallbackAudio(phrase, amount);
  }, 280);
}

export function playCustomVoiceOnPhone(text: string, amount?: number): void {
  playChimeTone();
  setTimeout(() => {
    speakOrFallbackAudio(text, amount);
  }, 240);
}
