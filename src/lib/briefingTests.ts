// Haalt de punten onder "## Om te testen" uit een briefing en maakt er een vooringevuld testformulier van.
import { newTestUrl, projectNames, tags } from "./data";

export interface TestIdea {
  raw: string; // tekst van het punt (markdown)
  titel: string;
  project: string;
  url: string | null; // link naar het vooringevulde formulier
}

const plain = (s: string) =>
  s.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();

function guessFormat(t: string): string {
  const s = t.toLowerCase();
  if (/carousel/.test(s)) return "Carousel";
  if (/\bugc\b/.test(s)) return "UGC";
  if (/\b(image|static|statics|afbeelding)\b/.test(s)) return "Image";
  if (/video|reels?\b/.test(s)) return "Video";
  return "";
}

export function ideaFromLine(text: string, briefingDate: string): TestIdea {
  const p = plain(text);
  const m = p.match(/^([^:]{2,40}):\s*(.+)$/);
  const project = m ? projectNames.find((n) => n.toLowerCase() === m[1]!.trim().toLowerCase()) : undefined;
  const rest = project ? m![2]! : p;
  // langste citaat is meestal de hook ("Winner" is eerder een verwijzing)
  const quotes = [...rest.matchAll(/["“„]([^"”]{3,200})["”]/g)].map((q) => q[1]!);
  const hook = quotes.sort((a, b) => b.length - a.length)[0] ?? "";
  const low = rest.toLowerCase();
  const hookType = tags.hooks.find((h) => low.includes(h.name.toLowerCase()))?.name ?? "";
  const angle = tags.angles.find((a) => rest.toLowerCase().includes(a.name.toLowerCase()))?.name ?? "";
  const first = rest.split(/(?<=[.!?])\s|:\s/)[0] ?? rest;
  const short = first.length > 80 ? `${first.slice(0, 77).trimEnd()}…` : first.replace(/[.]$/, "");
  const titel = short.charAt(0).toUpperCase() + short.slice(1);
  return {
    raw: text,
    titel,
    project: project ?? "algemeen",
    url: newTestUrl({
      titel,
      project: project ?? "algemeen",
      hook,
      hook_type: hookType,
      angle,
      format: guessFormat(rest),
      hypothese: rest,
      bron: `briefing ${briefingDate}`,
    }),
  };
}

/** Splitst een briefing in: tekst vóór "Om te testen", de punten, en tekst erna. */
export function splitTestSection(body: string, date: string): { before: string; heading: string; ideas: TestIdea[]; after: string } | null {
  const lines = body.split("\n");
  const start = lines.findIndex((l) => /^##\s+Om te testen\s*$/i.test(l.trim()));
  if (start === -1) return null;
  let end = lines.findIndex((l, i) => i > start && /^##?\s/.test(l));
  if (end === -1) end = lines.length;
  const ideas: TestIdea[] = [];
  for (const l of lines.slice(start + 1, end)) {
    const m = l.match(/^\s*[-*]\s+(?:\[[ xX]\]\s+)?(.+)$/);
    if (m) ideas.push(ideaFromLine(m[1]!, date));
  }
  if (!ideas.length) return null;
  return {
    before: lines.slice(0, start).join("\n"),
    heading: lines[start]!.replace(/^##\s+/, "").trim(),
    ideas,
    after: lines.slice(end).join("\n"),
  };
}
