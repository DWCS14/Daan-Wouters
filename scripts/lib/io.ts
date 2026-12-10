// Kleine hulpfuncties voor bestanden lezen/schrijven vanuit de scripts.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

export function path(...parts: string[]): string {
  return resolve(ROOT, ...parts);
}

export function readJson<T>(rel: string, fallback: T): T {
  const p = path(rel);
  if (!existsSync(p)) return fallback;
  try {
    return JSON.parse(readFileSync(p, "utf8")) as T;
  } catch (err) {
    console.error(`[io] Kon ${rel} niet lezen:`, err);
    return fallback;
  }
}

export function writeJson(rel: string, data: unknown): void {
  const p = path(rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(data, null, 2) + "\n", "utf8");
}

export function writeText(rel: string, text: string): void {
  const p = path(rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text, "utf8");
}

/** Datum als YYYY-MM-DD in Nederlandse tijd. */
export function dateNL(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(d);
}
