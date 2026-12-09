"use client";

import { useEffect, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { parseVoiceAmount } from "@/lib/spanish-amount";

interface VoiceAmountButtonProps {
  onAmountDetected: (amount: number, transcript: string) => void;
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  0: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

export function VoiceAmountButton({
  onAmountDetected,
}: VoiceAmountButtonProps) {
  const [listening, setListening] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const win = window as unknown as Record<string, unknown>;
    const ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    setSupported(Boolean(ctor));
  }, []);

  const startListening = () => {
    if (typeof window === "undefined") return;

    if (!window.isSecureContext) {
      setFeedback(
        "El dictado por voz solo se activa con candado seguro (HTTPS). Usa los números grandes de abajo."
      );
      return;
    }

    const win = window as unknown as Record<string, unknown>;
    const SpeechRec = (win.SpeechRecognition ||
      win.webkitSpeechRecognition) as
      | (new () => SpeechRecognitionLike)
      | undefined;

    if (!SpeechRec) {
      setFeedback("Usa los botones grandes de abajo para escribir el monto.");
      return;
    }

    try {
      navigator.vibrate?.(15);
      const recognition = new SpeechRec();
      recognition.lang = "es-MX";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      setListening(true);
      setFeedback('Di fuerte: "Ochenta y cinco pesos"...');

      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript || "";
        const parsed = parseVoiceAmount(transcript);
        if (parsed !== null) {
          setFeedback(`Listo, anotamos $${parsed}`);
          onAmountDetected(parsed, transcript);
        } else {
          setFeedback(`Escuché "${transcript}". Intenta decir solo el precio.`);
        }
      };

      recognition.onerror = () => {
        setFeedback("No se escuchó claro. Intenta otra vez o usa los botones.");
        setListening(false);
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognition.start();
    } catch {
      setListening(false);
      setFeedback("Permite el micrófono o usa los botones grandes de abajo.");
    }
  };

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={startListening}
        disabled={listening || !supported}
        className={`tap-target flex w-full items-center justify-center gap-2.5 rounded-full px-4 py-3 text-sm font-bold transition-all ${
          listening
            ? "animate-pulse bg-[#5F259F] text-white shadow-md shadow-purple-700/20"
            : supported
            ? "card-clean text-[#111827] active:scale-[0.98]"
            : "border border-[#ECEEF2] bg-[#F3F4F6] text-[#6B7280]"
        }`}
      >
        {listening ? (
          <>
            <Mic className="h-5 w-5" />
            <span>Te estoy escuchando...</span>
          </>
        ) : supported ? (
          <>
            <Mic className="h-5 w-5 text-[#5F259F]" />
            <span>Dictar monto por voz</span>
          </>
        ) : (
          <>
            <MicOff className="h-4 w-4" />
            <span>Usa el teclado para ingresar el monto</span>
          </>
        )}
      </button>
      {feedback && (
        <p className="text-center text-xs font-bold text-[#5F259F]">
          {feedback}
        </p>
      )}
    </div>
  );
}
