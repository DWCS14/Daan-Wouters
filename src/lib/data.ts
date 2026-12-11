// Leest alle data- en configbestanden. Vite bundelt ze bij het bouwen in de site,
// dus na elke dagelijkse run (nieuwe JSON → push → deploy) staat de nieuwe data online.

import type {
  Ad, AdsFile, MetaFile, NewsFile, SettingsConfig, SourcesConfig, SwipeFile, TagsConfig, TestsFile, WatchBrand,
  WatchlistConfig, YoutubeFile,
} from "./types";
import { tagText } from "./tagging";
import { parseFrontmatter } from "./frontmatter";
import settingsJson from "../../config/settings.json";
import sourcesJson from "../../config/sources.json";
import tagsJson from "../../config/tags.json";
import watchlistJson from "../../config/watchlist.json";

export const settings = settingsJson as unknown as SettingsConfig;
export const sources = sourcesJson as unknown as SourcesConfig;
export const tags = tagsJson as unknown as TagsConfig;
export const watchlist = watchlistJson as unknown as WatchlistConfig;

function one<T>(mods: Record<string, unknown>, fallback: T): T {
  const v = Object.values(mods)[0];
  return (v as T) ?? fallback;
}

const now = new Date().toISOString();
const adsFile = one<AdsFile>(import.meta.glob("/data/ads/ads.json", { eager: true, import: "default" }), { updatedAt: now, mode: "mock", ads: [] });
export const youtube = one<YoutubeFile>(import.meta.glob("/data/youtube.json", { eager: true, import: "default" }), { updatedAt: now, mode: "mock", videos: [] });
export const news = one<NewsFile>(import.meta.glob("/data/news.json", { eager: true, import: "default" }), { updatedAt: now, mode: "mock", items: [] });
export const swipe = one<SwipeFile>(import.meta.glob("/data/swipe.json", { eager: true, import: "default" }), { items: [] });
export const tests = one<TestsFile>(import.meta.glob("/data/tests.json", { eager: true, import: "default" }), { items: [] });
export const meta = one<MetaFile | null>(import.meta.glob("/data/meta.json", { eager: true, import: "default" }), null);
export const brandtrackers = one<{ brandtrackers: { id: string; name: string; facebookPageId: string; activeAds?: number }[] }>(
  import.meta.glob("/data/trendtrack/brandtrackers.json", { eager: true, import: "default" }),
  { brandtrackers: [] },
).brandtrackers;

// ---------- watchlist-koppeling ----------
export interface WatchMatch {
  group: string;
  brand: string; // naam in watchlist
  niche: string;
  competitorOf?: string;
}

const byTracker = new Map<string, WatchMatch>();
const byPage = new Map<string, WatchMatch>();
const byName = new Map<string, WatchMatch>();
function register(b: WatchBrand, m: WatchMatch) {
  if (b.trendtrackBrandtrackerId) byTracker.set(b.trendtrackBrandtrackerId, m);
  if (b.facebookPageId) byPage.set(b.facebookPageId, m);
  byName.set(b.name.toLowerCase().trim(), m);
}
for (const g of watchlist.groups) {
  for (const b of g.brands) {
    register(b, { group: g.name, brand: b.name, niche: b.niche ?? "" });
    for (const c of b.concurrenten ?? []) {
      register(c, { group: g.name, brand: c.name, niche: c.niche ?? b.niche ?? "", competitorOf: b.name });
    }
  }
}

export function matchWatch(ad: Pick<Ad, "facebookPageId" | "brand" | "brandtrackerId">): WatchMatch | undefined {
  return (
    (ad.brandtrackerId && byTracker.get(ad.brandtrackerId)) ||
    (ad.facebookPageId && byPage.get(ad.facebookPageId)) ||
    byName.get(ad.brand.toLowerCase().trim())
  );
}

// ---------- verrijkte ads ----------
export interface EnrichedAd extends Ad {
  hooks: string[];
  angles: string[];
  watch?: WatchMatch;
  niche: string;
}

export const ads: EnrichedAd[] = adsFile.ads.map((a) => {
  const text = [a.body, a.title].filter(Boolean).join("\n");
  const watch = matchWatch(a);
  return {
    ...a,
    hooks: tagText(a.body || a.title, tags.hooks),
    angles: tagText(text, tags.angles),
    watch,
    niche: watch?.niche && watch.niche !== "TODO" ? watch.niche : "",
  };
});
export const adsUpdatedAt = adsFile.updatedAt;
export const adsMode = adsFile.mode;

// ---------- briefings ----------
export interface Briefing {
  date: string;
  data: Record<string, string | string[] | boolean>;
  body: string;
}

const briefingFiles = import.meta.glob("/data/briefings/*.md", { eager: true, query: "?raw", import: "default" }) as Record<string, string>;
const allBriefings: Briefing[] = Object.entries(briefingFiles)
  .map(([path, raw]) => {
    const { data, body } = parseFrontmatter(raw);
    const fromName = path.split("/").pop()!.replace(/\.md$/, "");
    return { date: String(data.date ?? fromName), data, body };
  })
  .sort((a, b) => b.date.localeCompare(a.date));
// Zodra er een echte briefing is, verdwijnen de voorbeeldbriefingen uit beeld.
const realBriefings = allBriefings.filter((b) => b.data.voorbeeld !== true);
export const briefings: Briefing[] = realBriefings.length ? realBriefings : allBriefings;

// ---------- weekrecaps ----------
export interface Recap {
  week: string; // bijv. 2026-W50
  van: string;
  tot: string;
  voorbeeld: boolean;
  body: string; // markdown zonder het LinkedIn-concept
  linkedin: string; // platte tekst van het LinkedIn-concept, of ""
}

const recapFiles = import.meta.glob("/data/recaps/*.md", { eager: true, query: "?raw", import: "default" }) as Record<string, string>;
const allRecaps: Recap[] = Object.entries(recapFiles)
  .map(([path, raw]) => {
    const { data, body } = parseFrontmatter(raw);
    const lines = body.split("\n");
    const start = lines.findIndex((l) => /^##\s+LinkedIn/i.test(l.trim()));
    let end = start === -1 ? -1 : lines.findIndex((l, i) => i > start && /^##?\s/.test(l));
    if (end === -1) end = lines.length;
    const linkedin = start === -1 ? "" : lines.slice(start + 1, end).join("\n").replace(/^```\w*\n?|\n?```$/g, "").trim();
    const rest = start === -1 ? body : [...lines.slice(0, start), ...lines.slice(end)].join("\n");
    return {
      week: String(data.week ?? path.split("/").pop()!.replace(/\.md$/, "")),
      van: String(data.van ?? ""),
      tot: String(data.tot ?? ""),
      voorbeeld: data.voorbeeld === true,
      body: rest.trim().replace(/^#\s+.*\n+/, "").trim(),
      linkedin,
    };
  })
  .sort((a, b) => b.week.localeCompare(a.week));
// Zodra er een echte recap is, verdwijnt de voorbeeldrecap uit beeld.
const realRecaps = allRecaps.filter((r) => !r.voorbeeld);
export const recaps: Recap[] = realRecaps.length ? realRecaps : allRecaps;

export function mentionsOf(needle: string): { date: string; text: string }[] {
  const n = needle.toLowerCase();
  const out: { date: string; text: string }[] = [];
  for (const b of briefings) {
    for (const line of b.body.split("\n")) {
      if (line.toLowerCase().includes(n)) out.push({ date: b.date, text: line.replace(/^\s*(?:[-*+]|\d+\.)\s+/, "").trim() });
    }
  }
  return out;
}

// ---------- algemeen ----------
export const mockParts = [
  adsFile.mode === "mock" && "ads (TrendTrack / Meta Ad Library nog niet gekoppeld)",
  youtube.mode === "mock" && "YouTube",
  news.mode === "mock" && "nieuws",
  swipe.items.some((s) => s.mock) && "swipe file",
  briefings.some((b) => b.data.voorbeeld === true) && "briefing",
  tests.items.some((t) => t.mock) && "tests",
  recaps.some((r) => r.voorbeeld) && "weekrecap",
].filter(Boolean) as string[];
export const isMock = mockParts.length > 0;

export const lastUpdated = [meta?.lastRun, adsFile.updatedAt, youtube.updatedAt, news.updatedAt]
  .filter(Boolean)
  .sort()
  .pop() as string;

export function githubUrl(path: string): string | null {
  const { owner, repo } = settings.github;
  if (!owner || !repo) return null;
  return `https://github.com/${owner}/${repo}/${path}`;
}

/** Namen uit de groep "Eigen projecten" in config/watchlist.json. */
export const projectNames: string[] = watchlist.groups.find((g) => g.name === "Eigen projecten")?.brands.map((b) => b.name) ?? [];

/** "Dynamic Voetbal" → "dynamic-voetbal" (voor de URL /project/:id). */
export function slugify(name: string): string {
  return name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
/** Link naar de projectpagina, of null als het geen eigen project is. */
export function projectPath(name: string): string | null {
  return projectNames.includes(name) ? `/project/${slugify(name)}` : null;
}

export interface TestPrefill {
  titel?: string;
  project?: string;
  hook?: string;
  hook_type?: string;
  angle?: string;
  format?: string;
  hypothese?: string;
  bron?: string;
}

/** Link naar het testformulier op GitHub, zoveel mogelijk vooringevuld. */
export function newTestUrl(p: TestPrefill = {}): string | null {
  const q = new URLSearchParams({ template: "test.yml" });
  if (p.titel) q.set("title", `[Test] ${p.titel}`);
  for (const [k, v] of Object.entries(p)) if (v) q.set(k, v);
  return githubUrl(`issues/new?${q.toString()}`);
}

// ---------- tags uit formulieren ----------
const tagIdByName = (list: { id: string; name: string }[]) => new Map(list.flatMap((t) => [[t.name.toLowerCase(), t.id], [t.id.toLowerCase(), t.id]]));
const hookIdByName = tagIdByName(tags.hooks);
const angleIdByName = tagIdByName(tags.angles);

/** Hook-types van een swipe of test: de gekozen hook-type uit het formulier, anders automatisch uit de hook-tekst. */
export function hookIdsFor(hookText: string, hookType?: string): string[] {
  const chosen = hookType ? hookIdByName.get(hookType.trim().toLowerCase()) : undefined;
  return chosen ? [chosen] : tagText(hookText, tags.hooks);
}
/** Angle-naam (of id) → tag-id, of "" als hij niet in tags.json staat. */
export function angleIdFor(angle: string): string {
  return angleIdByName.get(angle.trim().toLowerCase()) ?? "";
}
/** Hook-type-naam (of id) → tag-id, of "". */
export function hookIdFor(name: string): string {
  return hookIdByName.get(name.trim().toLowerCase()) ?? "";
}
