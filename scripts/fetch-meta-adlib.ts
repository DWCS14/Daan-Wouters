// Haalt ads op uit de Meta Ad Library API (Graph API, endpoint ads_archive).
//
//   npm run fetch:meta            → dagelijkse run (haalt alleen op als metaAdLibrary.dailyRunEnabled = true)
//   npm run fetch:meta -- --test  → kleine test: 1 merk, max 3 ads, schrijft alleen data/meta-adlib/test-result.json
//
// Zonder META_ADLIB_TOKEN gebeurt er niets (status "mock") en blijft alle data staan.
//
// VEILIGHEID
// - Het token komt alleen uit de omgeving (GitHub Secret META_ADLIB_TOKEN, of lokaal .env).
// - Het token gaat mee in een Authorization-header, niet in de URL, en wordt nooit gelogd.
// - ad_snapshot_url bevat het token: dat veld wordt wel opgevraagd (zoals gevraagd), maar
//   direct weggegooid. We linken in plaats daarvan naar https://www.facebook.com/ads/library/?id=<id>.
// - Vóór elke schrijfactie controleren we dat het token nergens in de uitvoer staat.

import { existsSync, readdirSync, unlinkSync } from "node:fs";
import type { Ad, AdsFile, AdsHistoryDay, MetaFile, SettingsConfig, WatchBrand, WatchlistConfig } from "../src/lib/types.ts";
import { dateNL, path, readJson, writeJson } from "./lib/io.ts";
import { readMeta } from "./lib/meta.ts";
import { toAd, type ArchiveAd } from "./lib/metaAdlib.ts";

const TEST = process.argv.includes("--test");
try {
  if (existsSync(path(".env"))) process.loadEnvFile(path(".env"));
} catch {
  /* geen .env, prima */
}
const TOKEN = process.env.META_ADLIB_TOKEN?.trim() ?? "";
const settings = readJson<SettingsConfig>("config/settings.json", {} as SettingsConfig);
const cfg = settings.metaAdLibrary ?? { apiVersion: "v27.0", dailyRunEnabled: false, maxAdsPerBrand: 25, activeStatus: "ALL" as const, countries: ["NL"] };
const GRAPH = `https://graph.facebook.com/${cfg.apiVersion}`;
const FIELDS = [
  "id",
  "page_id",
  "page_name",
  "ad_creative_bodies",
  "ad_delivery_start_time",
  "ad_delivery_stop_time",
  "publisher_platforms",
  "eu_total_reach",
  "ad_snapshot_url", // bevat het token → wordt hieronder meteen weggegooid
];
const today = dateNL();
const nowIso = new Date().toISOString();
const DAY = 86_400_000;
const usage = { requests: 0, rows: 0 };

// ---------- veiligheid ----------
/** Haalt het token (en elk access_token=...) uit een tekst, voor logs en foutmeldingen. */
function scrub(s: string): string {
  let out = s.replace(/access_token=[^&\s"']+/gi, "access_token=***");
  if (TOKEN) out = out.split(TOKEN).join("***");
  return out;
}
/** Schrijft JSON alleen als het token er gegarandeerd niet in staat. */
function safeWrite(rel: string, data: unknown): void {
  const text = JSON.stringify(data);
  if ((TOKEN && text.includes(TOKEN)) || /access_token|ad_snapshot_url/i.test(text)) {
    throw new Error(`Veiligheidsstop: ${rel} zou een token of snapshot-URL bevatten. Niets opgeslagen.`);
  }
  writeJson(rel, data);
}

// ---------- status ----------
type MetaStatus = NonNullable<MetaFile["metaAdLibrary"]>;
function saveMeta(patch: Partial<MetaStatus>, status: "ok" | "error" | "mock" | "skipped", message: string) {
  const meta = readMeta();
  const prevInfo: MetaStatus = meta.metaAdLibrary ?? {
    mode: "mock", date: today, requests: 0, adsFetched: 0, brands: 0, tokenExpiresAt: null, dataAccessExpiresAt: null, tokenCheckedAt: null,
  };
  meta.metaAdLibrary = { ...prevInfo, ...patch };
  const prev = meta.sources.metaAdLibrary;
  meta.sources.metaAdLibrary = {
    status,
    lastSuccess: status === "ok" || status === "mock" ? nowIso : prev?.lastSuccess ?? null,
    message: scrub(message),
  };
  meta.lastRun = nowIso;
  safeWrite("data/meta.json", meta);
}

// ---------- API ----------
class GraphError extends Error {
  constructor(public status: number, public code: number | string, message: string) {
    super(message);
  }
}

async function graph<T>(route: string, query: Record<string, string>): Promise<T> {
  const url = `${GRAPH}/${route}?${new URLSearchParams(query).toString()}`;
  usage.requests++;
  let res: Response;
  try {
    res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}` }, signal: AbortSignal.timeout(30_000) });
  } catch (e) {
    throw new GraphError(0, "netwerk", scrub((e as Error).message));
  }
  const body = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: number; error_subcode?: number } } & T;
  if (!res.ok || body.error) {
    throw new GraphError(res.status, body.error?.code ?? res.status, scrub(body.error?.message ?? `HTTP ${res.status}`));
  }
  return body;
}

interface ArchivePage {
  data: ArchiveAd[];
  paging?: { cursors?: { after?: string }; next?: string };
}

async function adsForPage(pageId: string, max: number): Promise<ArchiveAd[]> {
  const out: ArchiveAd[] = [];
  let after: string | undefined;
  while (out.length < max) {
    const q: Record<string, string> = {
      ad_type: "ALL",
      ad_active_status: cfg.activeStatus,
      ad_reached_countries: JSON.stringify(cfg.countries),
      search_page_ids: JSON.stringify([pageId]),
      fields: FIELDS.join(","),
      limit: String(Math.min(50, max - out.length)),
    };
    // eigen vervolg-URL bouwen met de cursor: paging.next bevat het token en gebruiken we dus niet
    if (after) q.after = after;
    const page = await graph<ArchivePage>("ads_archive", q);
    out.push(...page.data);
    usage.rows += page.data.length;
    after = page.paging?.cursors?.after;
    if (!page.paging?.next || !after || !page.data.length) break;
  }
  return out.slice(0, max);
}

/** Vraagt (gratis) op wanneer het token verloopt. Lukt dat niet, dan null. */
async function tokenInfo(): Promise<{ expiresAt: string | null; dataAccessExpiresAt: string | null; valid: boolean } | null> {
  try {
    const r = await graph<{ data?: { is_valid?: boolean; expires_at?: number; data_access_expires_at?: number } }>("debug_token", { input_token: TOKEN });
    const d = r.data ?? {};
    const iso = (s?: number) => (s && s > 0 ? new Date(s * 1000).toISOString() : null);
    return { valid: d.is_valid !== false, expiresAt: iso(d.expires_at), dataAccessExpiresAt: iso(d.data_access_expires_at) };
  } catch (e) {
    // 190 = ongeldig of verlopen token
    if ((e as GraphError).code === 190) return { valid: false, expiresAt: null, dataAccessExpiresAt: null };
    console.log(`[meta-adlib] Vervaldatum token niet op te vragen (${(e as Error).message}). Niet erg: vernieuw het long-lived token ca. elke 60 dagen.`);
    return null;
  } finally {
    usage.requests--; // debug_token telt niet mee als ophaal-request
  }
}

function watchedPages(): { name: string; pageId: string }[] {
  const w = readJson<WatchlistConfig>("config/watchlist.json", { groups: [] });
  const out = new Map<string, string>();
  const add = (b: WatchBrand) => {
    const id = (b.facebookPageId ?? "").trim();
    if (/^\d+$/.test(id) && !out.has(id)) out.set(id, b.name);
  };
  for (const g of w.groups) for (const b of g.brands) { add(b); (b.concurrenten ?? []).forEach(add); }
  return [...out.entries()].map(([pageId, name]) => ({ pageId, name }));
}

// ---------- hoofdprogramma ----------
async function main() {
  if (!TOKEN) {
    console.log("[meta-adlib] Geen META_ADLIB_TOKEN → overgeslagen (er verandert niets).");
    saveMeta({ mode: readMeta().metaAdLibrary?.mode ?? "mock" }, "mock", "Geen token: nog niet gekoppeld");
    return;
  }

  // Altijd eerst de vervaldatum checken (gratis), ook als het ophalen nog uit staat.
  const info = await tokenInfo();
  const tokenPatch: Partial<MetaStatus> = info
    ? { tokenExpiresAt: info.expiresAt, dataAccessExpiresAt: info.dataAccessExpiresAt, tokenCheckedAt: nowIso }
    : { tokenCheckedAt: null };
  if (info && !info.valid) {
    saveMeta(tokenPatch, "error", "Token is ongeldig of verlopen. Maak een nieuw token en zet het in de secret META_ADLIB_TOKEN.");
    process.exitCode = 1;
    return;
  }

  const pages = watchedPages();
  if (!pages.length) {
    saveMeta(tokenPatch, "skipped", "Geen merken met een facebookPageId in config/watchlist.json");
    console.log("[meta-adlib] Geen enkel merk heeft een facebookPageId: niets op te halen.");
    return;
  }

  if (TEST) {
    const p = pages[0]!;
    const raw = await adsForPage(p.pageId, 3);
    const sample = raw.map((a) => toAd(a, p.name, nowIso));
    safeWrite("data/meta-adlib/test-result.json", {
      date: nowIso,
      brand: p.name,
      requests: usage.requests,
      ads: sample.map((a) => ({ id: a.id, brand: a.brand, status: a.status, daysRunning: a.daysRunning, reach: a.reach, body: a.body.slice(0, 140), adLibraryUrl: a.adLibraryUrl })),
      tokenExpiresAt: info?.expiresAt ?? null,
    });
    saveMeta(tokenPatch, "ok", `Test gelukt: ${sample.length} ads van ${p.name}`);
    console.log(`[meta-adlib] Test gelukt: ${sample.length} ads van ${p.name}. Zie data/meta-adlib/test-result.json`);
    return;
  }

  if (!cfg.dailyRunEnabled) {
    saveMeta(tokenPatch, "skipped", "Token aanwezig, maar dailyRunEnabled staat uit (config/settings.json)");
    console.log("[meta-adlib] Token gevonden, maar metaAdLibrary.dailyRunEnabled = false → niets opgehaald.");
    return;
  }

  const fetched: Ad[] = [];
  const failed: string[] = [];
  let reason = ""; // laatste foutmelding van Meta, voor de pagina Bronnen
  for (const p of pages) {
    try {
      const raw = await adsForPage(p.pageId, cfg.maxAdsPerBrand);
      fetched.push(...raw.map((a) => toAd(a, p.name, nowIso)));
      console.log(`[meta-adlib] ${p.name}: ${raw.length} ads`);
    } catch (e) {
      const err = e as GraphError;
      failed.push(p.name);
      reason = `${err.code}: ${err.message}`;
      console.error(`[meta-adlib] ${p.name} mislukt: ${err.message}`);
      // token- of rechtenprobleem: geen zin om de andere merken te proberen
      if (err.code === 190 || err.code === 10 || err.code === 200) break;
    }
  }

  if (!fetched.length) {
    saveMeta({ ...tokenPatch, requests: usage.requests }, "error", `Geen ads opgehaald${failed.length ? ` (mislukt: ${failed.join(", ")}; Meta meldt ${reason})` : ""}. Oude data blijft staan.`);
    process.exitCode = 1;
    return;
  }

  // samenvoegen met bestaande ads; voorbeeld-ads verdwijnen bij de eerste echte data
  const old = readJson<AdsFile>("data/ads/ads.json", { updatedAt: "", mode: "live", ads: [] });
  if (old.mode === "mock" && existsSync(path("data/ads/history"))) {
    for (const f of readdirSync(path("data/ads/history"))) {
      const h = readJson<AdsHistoryDay | null>(`data/ads/history/${f}`, null);
      if (h?.mode === "mock") unlinkSync(path(`data/ads/history/${f}`));
    }
  }
  const byId = new Map(old.ads.filter((a) => !a.mock && old.mode !== "mock").map((a) => [a.id, a]));
  const newIds: string[] = [];
  for (const a of fetched) {
    if (!byId.has(a.id)) newIds.push(a.id);
    byId.set(a.id, { ...byId.get(a.id), ...a });
  }
  const all = [...byId.values()].filter((a) => a.status === "active" || Date.now() - new Date(a.lastSeenAt ?? a.fetchedAt).getTime() < 180 * DAY);
  safeWrite("data/ads/ads.json", { updatedAt: nowIso, mode: "live", ads: all } satisfies AdsFile);

  // nieuwe ads van vandaag in de dag-historie (gedeeld met TrendTrack)
  const histPath = `data/ads/history/${today}.json`;
  const prevHist = readJson<AdsHistoryDay | null>(histPath, null);
  const base = prevHist?.mode === "live" ? prevHist : null;
  safeWrite(histPath, {
    date: today,
    mode: "live",
    newAdIds: [...new Set([...(base?.newAdIds ?? []), ...newIds])],
    activeCount: all.filter((a) => a.status === "active").length,
    requests: (base?.requests ?? 0) + usage.requests,
    adsFetched: (base?.adsFetched ?? 0) + usage.rows,
    creditsUsed: base?.creditsUsed ?? 0,
  } satisfies AdsHistoryDay);

  saveMeta(
    { ...tokenPatch, mode: "live", date: today, requests: usage.requests, adsFetched: fetched.length, brands: pages.length - failed.length },
    failed.length ? "error" : "ok",
    `${fetched.length} ads van ${pages.length - failed.length} merken (${newIds.length} nieuw)${failed.length ? `; mislukt: ${failed.join(", ")} (Meta meldt ${reason})` : ""}`,
  );
}

main().catch((e) => {
  const msg = scrub((e as Error).message ?? String(e));
  console.error(`[meta-adlib] Fout: ${msg}`);
  try {
    saveMeta({}, "error", msg);
  } catch {
    /* status opslaan mislukt; log hierboven is genoeg */
  }
  process.exitCode = 1;
});
