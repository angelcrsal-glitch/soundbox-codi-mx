const UNITS = [
  "",
  "uno",
  "dos",
  "tres",
  "cuatro",
  "cinco",
  "seis",
  "siete",
  "ocho",
  "nueve",
];

const TEENS = [
  "diez",
  "once",
  "doce",
  "trece",
  "catorce",
  "quince",
  "dieciséis",
  "diecisiete",
  "dieciocho",
  "diecinueve",
];

const TWENTIES = [
  "veinte",
  "veintiuno",
  "veintidós",
  "veintitrés",
  "veinticuatro",
  "veinticinco",
  "veintiséis",
  "veintisiete",
  "veintiocho",
  "veintinueve",
];

const TENS = [
  "",
  "",
  "",
  "treinta",
  "cuarenta",
  "cincuenta",
  "sesenta",
  "setenta",
  "ochenta",
  "noventa",
];

const HUNDREDS = [
  "",
  "ciento",
  "doscientos",
  "trescientos",
  "cuatrocientos",
  "quinientos",
  "seiscientos",
  "setecientos",
  "ochocientos",
  "novecientos",
];

function integerUnderThousandToSpanish(n: number): string {
  if (n === 0) return "cero";
  if (n === 100) return "cien";

  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const remainder = n % 100;

  if (hundreds > 0) {
    parts.push(HUNDREDS[hundreds]);
  }

  if (remainder > 0) {
    if (remainder < 10) {
      parts.push(UNITS[remainder]);
    } else if (remainder < 20) {
      parts.push(TEENS[remainder - 10]);
    } else if (remainder < 30) {
      parts.push(TWENTIES[remainder - 20]);
    } else {
      const tens = Math.floor(remainder / 10);
      const unit = remainder % 10;
      if (unit === 0) {
        parts.push(TENS[tens]);
      } else {
        parts.push(`${TENS[tens]} y ${UNITS[unit]}`);
      }
    }
  }

  return parts.join(" ");
}

function integerToSpanish(n: number): string {
  if (n === 0) return "cero";
  if (n < 1000) return integerUnderThousandToSpanish(n);

  const thousands = Math.floor(n / 1000);
  const remainder = n % 1000;

  let thousandStr = "";
  if (thousands === 1) {
    thousandStr = "mil";
  } else {
    const raw = integerUnderThousandToSpanish(thousands)
      .replace(/\buno$/, "un")
      .replace(/veintiuno$/, "veintiún");
    thousandStr = `${raw} mil`;
  }

  if (remainder === 0) return thousandStr;
  return `${thousandStr} ${integerUnderThousandToSpanish(remainder)}`;
}

/**
 * Convierte un monto numérico (1 a 99999.99) a palabras naturales en español mexicano.
 * Ej: 85 -> "ochenta y cinco pesos", 1 -> "un peso", 120.5 -> "ciento veinte pesos con cincuenta centavos"
 */
export function amountToSpanishWords(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) return "cero pesos";

  const clamped = Math.min(99999.99, Math.round(amount * 100) / 100);
  const whole = Math.floor(clamped);
  const cents = Math.round((clamped - whole) * 100);

  let wholeWords = integerToSpanish(whole);
  if (whole === 1) {
    wholeWords = "un";
  } else {
    wholeWords = wholeWords
      .replace(/\buno$/, "un")
      .replace(/veintiuno$/, "veintiún");
  }

  const pesoLabel = whole === 1 ? "peso" : "pesos";

  if (cents === 0) {
    return `${wholeWords} ${pesoLabel}`;
  }

  const centWords = integerToSpanish(cents).replace(/\buno$/, "un");
  const centLabel = cents === 1 ? "centavo" : "centavos";
  return `${wholeWords} ${pesoLabel} con ${centWords} ${centLabel}`;
}

export function buildSoundboxPhrase(amount: number): string {
  return `Pago recibido: ${amountToSpanishWords(amount)}`;
}

const WORD_VALUES: Record<string, number> = {
  cero: 0,
  un: 1,
  uno: 1,
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  trece: 13,
  catorce: 14,
  quince: 15,
  dieciseis: 16,
  diecisiete: 17,
  dieciocho: 18,
  diecinueve: 19,
  veinte: 20,
  veintiun: 21,
  veintiuno: 21,
  veintidos: 22,
  veintitres: 23,
  veinticuatro: 24,
  veinticinco: 25,
  veintiseis: 26,
  veintisiete: 27,
  veintiocho: 28,
  veintinueve: 29,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
  cien: 100,
  ciento: 100,
  doscientos: 200,
  trescientos: 300,
  cuatrocientos: 400,
  quinientos: 500,
  seiscientos: 600,
  setecientos: 700,
  ochocientos: 800,
  novecientos: 900,
};

function normalizeSpanish(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Extrae el monto dictado por voz en español ("Cobrar 85 pesos", "ochenta y cinco pesos", "$120.50").
 */
export function parseVoiceAmount(transcript: string): number | null {
  const clean = normalizeSpanish(transcript).trim();
  if (!clean) return null;

  // 1. Intentar dígitos directos primero (ej. "cobrar 85 pesos", "$120.50", "1,250")
  const numericMatch = clean.match(/(\d[\d,]*(?:\.\d{1,2})?)/);
  if (numericMatch) {
    const parsed = Number.parseFloat(numericMatch[1].replace(/,/g, ""));
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 8000) {
      return Math.round(parsed * 100) / 100;
    }
  }

  // 2. Intentar palabras en español ("ochenta y cinco pesos", "cincuenta", "mil doscientos")
  const tokens = clean
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t && t !== "y" && t !== "cobrar" && t !== "cobra" && t !== "pesos" && t !== "peso" && t !== "de");

  if (tokens.length === 0) return null;

  let total = 0;
  let current = 0;
  let matchedAny = false;

  for (const token of tokens) {
    if (token === "mil") {
      matchedAny = true;
      total += (current === 0 ? 1 : current) * 1000;
      current = 0;
      continue;
    }
    const val = WORD_VALUES[token];
    if (val !== undefined) {
      matchedAny = true;
      current += val;
    }
  }

  const finalAmount = total + current;
  if (!matchedAny || finalAmount <= 0 || finalAmount > 8000) {
    return null;
  }

  return finalAmount;
}

/**
 * Terminal tradicional en México: 3.5% + 16% IVA = 4.06% efectivo sobre el ticket.
 */
export const TRADITIONAL_TERMINAL_RATE = 0.035 * 1.16;

export function calculateTerminalFeeSaved(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.round(amount * TRADITIONAL_TERMINAL_RATE * 100) / 100;
}

export function formatMxn(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
