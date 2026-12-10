import { NextResponse } from "next/server";
import { buildSoundboxPhrase } from "@/lib/spanish-amount";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const customText = searchParams.get("text")?.trim().slice(0, 80);
  const rawAmount = Number(searchParams.get("amount") ?? "85");
  const format = searchParams.get("format");
  const safeAmount =
    Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : 85;

  const text =
    customText && customText.length > 0
      ? customText
      : buildSoundboxPhrase(safeAmount);

  if (format === "json") {
    return NextResponse.json(
      { amount: safeAmount, text, lang: "es-MX" },
      {
        headers: {
          "Cache-Control": "public, max-age=86400",
        },
      }
    );
  }

  // Intentar generar MP3 ligero en español apto para ESP32-audioI2S
  const ttsEndpoint = `https://translate.google.com/translate_tts?ie=UTF-8&tl=es-MX&client=tw-ob&q=${encodeURIComponent(
    text
  )}`;

  try {
    const upstream = await fetch(ttsEndpoint, {
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
      signal: AbortSignal.timeout(6000),
    });

    if (upstream.ok) {
      const audioBuffer = await upstream.arrayBuffer();
      return new NextResponse(audioBuffer, {
        status: 200,
        headers: {
          "Content-Type": "audio/mpeg",
          "Content-Length": String(audioBuffer.byteLength),
          "Cache-Control": "public, max-age=86400",
          "X-Spoken-Text": encodeURIComponent(text),
        },
      });
    }
  } catch (err) {
    console.warn("[api/tts] No se pudo obtener stream remoto TTS:", err);
  }

  return NextResponse.json(
    {
      amount: safeAmount,
      text,
      fallback: "use-local-chime",
    },
    { status: 200 }
  );
}
