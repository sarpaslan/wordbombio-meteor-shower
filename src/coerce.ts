import { WORD } from "./tuning.js";

const TYPED_LETTER = /[\p{L}\p{M}'\- ]/u;
const UNSAFE = /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export const record = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {});

export const field = (value: unknown, key: string): unknown => (isRecord(value) && Object.hasOwn(value, key) ? value[key] : undefined);

export const num = (value: unknown, fallback = 0): number => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

export const whole = (value: unknown, min: number, max: number, fallback = min): number => Math.min(max, Math.max(min, Math.round(num(value, fallback))));

export function clean(value: unknown, max: number): string {
  return typeof value === "string" ? Array.from(value.replace(UNSAFE, "")).slice(0, max).join("") : "";
}

function upper(value: string, language: string): string {
  try {
    return value.toLocaleUpperCase(language);
  } catch {
    return value.toUpperCase();
  }
}

export function typedWord(raw: unknown, language: string): string {
  if (typeof raw !== "string") return "";
  return Array.from(upper(raw.slice(0, WORD.typedMax * 4).normalize("NFC"), language))
    .filter((ch) => TYPED_LETTER.test(ch))
    .slice(0, WORD.typedMax)
    .join("");
}
