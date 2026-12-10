import type { TagRule } from "./types";

const regexCache = new Map<string, RegExp | null>();
function re(p: string): RegExp | null {
  if (!regexCache.has(p)) {
    try {
      regexCache.set(p, new RegExp(p, "i"));
    } catch {
      console.warn(`Ongeldige regex in config/tags.json: ${p}`);
      regexCache.set(p, null);
    }
  }
  return regexCache.get(p)!;
}

/** Eerste zin van een tekst (daar zit de hook). */
export function opening(text: string): string {
  const first = text.trim().split(/\n/)[0] ?? "";
  const m = first.match(/^.*?[.!?](?=\s|$)/);
  return (m ? m[0] : first).slice(0, 200);
}

/** Geeft de id's terug van alle regels die matchen. */
export function tagText(text: string, rules: TagRule[]): string[] {
  if (!text) return [];
  const full = text.toLowerCase();
  const open = opening(text).toLowerCase();
  return rules
    .filter((r) => {
      const t = r.scope === "opening" ? open : full;
      return (
        r.keywords.some((k) => k && t.includes(k.toLowerCase())) ||
        (r.patterns ?? []).some((p) => re(p)?.test(t))
      );
    })
    .map((r) => r.id);
}
