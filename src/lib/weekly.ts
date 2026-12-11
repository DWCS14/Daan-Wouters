// Weekcijfers voor het dashboard: aandeel hook-types of angles in nieuwe ads per week.
import type { EnrichedAd } from "./data";
import type { TagRule } from "./types";

export const MAX_WEEKS = 12;
export const TOP_N = 5; // daarna valt alles in "Overig" (vaste kleuren, nooit een 7e/8e tint erbij)
export const OTHER = "__overig";

export type Group = "alle" | "eigen" | "dtc";
export const GROUP_LABEL: Record<Group, string> = {
  alle: "Alle merken",
  eigen: "Eigen projecten + concurrenten",
  dtc: "DTC & e-commerce",
};

export function inGroup(a: EnrichedAd, g: Group): boolean {
  if (g === "alle") return true;
  if (g === "eigen") return a.watch?.group === "Eigen projecten";
  return a.watch?.group === "DTC & e-commerce";
}

/** Maandag 00:00 (lokale tijd) van de week waarin t valt. */
function weekStart(t: Date): Date {
  const d = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  const dow = (d.getDay() + 6) % 7; // ma = 0
  d.setDate(d.getDate() - dow);
  return d;
}

/** ISO-weeknummer. */
export function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - y0.getTime()) / 86_400_000 + 1) / 7);
}

export interface Series {
  id: string; // tag-id, of OTHER
  name: string;
  slot: number; // 0..TOP_N-1 voor een kleur, -1 voor Overig
}

export interface WeekRow {
  start: Date;
  label: string; // "wk 50"
  n: number; // aantal nieuwe ads in deze week (na groepfilter)
  tagged: number; // aantal ads met minstens één herkend type
  shares: number[]; // per serie, 0..1, telt op tot 1 (of alles 0 als tagged = 0)
  counts: number[];
}

/**
 * Kiest de series één keer op basis van ALLE ads van de laatste MAX_WEEKS weken, zodat een kleur
 * bij hetzelfde type blijft, wat je ook filtert. De rest valt in "Overig".
 */
export function pickSeries(allAds: EnrichedAd[], rules: TagRule[], key: "hooks" | "angles", now = new Date()): Series[] {
  const from = weekStart(now);
  from.setDate(from.getDate() - 7 * (MAX_WEEKS - 1));
  const recent = allAds.filter((a) => new Date(a.firstSeenAt) >= from);
  const ranked = rules
    .map((r, i) => ({ r, i, n: recent.filter((a) => a[key].includes(r.id)).length }))
    .sort((a, b) => b.n - a.n || a.i - b.i);
  const top = ranked.slice(0, TOP_N).filter((x) => x.n > 0);
  const series: Series[] = top.map((x, slot) => ({ id: x.r.id, name: x.r.name, slot }));
  if (ranked.length > top.length) series.push({ id: OTHER, name: "Overig", slot: -1 });
  return series;
}

export function weeklyShares(list: EnrichedAd[], series: Series[], key: "hooks" | "angles", now = new Date()): WeekRow[] {
  const ids = new Set(series.filter((s) => s.id !== OTHER).map((s) => s.id));
  const first = weekStart(now);
  first.setDate(first.getDate() - 7 * (MAX_WEEKS - 1));
  const rows: WeekRow[] = [];
  for (let w = 0; w < MAX_WEEKS; w++) {
    const start = new Date(first);
    start.setDate(first.getDate() + 7 * w);
    const end = new Date(start);
    end.setDate(start.getDate() + 7);
    const inWeek = list.filter((a) => {
      const t = new Date(a.firstSeenAt);
      return t >= start && t < end;
    });
    // Elke ad telt één keer; heeft hij meerdere types, dan wordt hij eerlijk verdeeld.
    const counts = series.map(() => 0);
    let tagged = 0;
    for (const a of inWeek) {
      const tagsOfAd = a[key];
      if (!tagsOfAd.length) continue;
      tagged++;
      const part = 1 / tagsOfAd.length;
      for (const t of tagsOfAd) {
        const idx = ids.has(t) ? series.findIndex((s) => s.id === t) : series.findIndex((s) => s.id === OTHER);
        if (idx >= 0) counts[idx] += part;
      }
    }
    rows.push({
      start,
      label: `wk ${isoWeek(start)}`,
      n: inWeek.length,
      tagged,
      counts,
      shares: counts.map((c) => (tagged ? c / tagged : 0)),
    });
  }
  return rows;
}
