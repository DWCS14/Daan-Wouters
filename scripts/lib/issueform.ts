// Hulpfuncties voor GitHub Issue-formulieren (swipe en tests).

/** Leest de secties "### Label\n\nwaarde" uit de issue-tekst. Sleutels zijn kleine letters. */
export function parseIssueForm(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  const parts = body.replace(/\r\n/g, "\n").split(/^### /m).slice(1);
  for (const part of parts) {
    const nl = part.indexOf("\n");
    const label = (nl === -1 ? part : part.slice(0, nl)).trim().toLowerCase();
    const value = nl === -1 ? "" : part.slice(nl + 1).trim();
    // GitHub vult lege velden met "_No response_" en een niet-gekozen dropdown met "None"
    out[label] = value === "_No response_" || value === "None" ? "" : value;
  }
  return out;
}

export function safeUrl(s: string): string {
  const u = s.trim().split(/\s/)[0] ?? "";
  return /^https?:\/\//i.test(u) ? u : "";
}

/** Schrijft een waarde naar de uitvoer van een GitHub Actions-stap (voor volgende stappen). */
export async function setOutput(name: string, value: string): Promise<void> {
  const file = process.env.GITHUB_OUTPUT;
  if (!file) return;
  const { appendFileSync } = await import("node:fs");
  const delim = `EOF_${Math.random().toString(36).slice(2)}`;
  appendFileSync(file, `${name}<<${delim}\n${value}\n${delim}\n`);
}

/** Zoekt een tag op naam of id (hoofdletterongevoelig). "Anders"/leeg → "". Onbekend → de tekst zelf (oude vrije invoer). */
export function tagNameFrom(value: string, list: { id: string; name: string }[]): string {
  const v = value.trim();
  if (!v || v.toLowerCase() === "anders") return "";
  const low = v.toLowerCase();
  return list.find((t) => t.name.toLowerCase() === low || t.id.toLowerCase() === low)?.name ?? v;
}
