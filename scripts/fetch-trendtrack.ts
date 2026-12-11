// Haalt ads op uit TrendTrack (https://docs.trendtrack.io).
//
//   npm run fetch:trendtrack            → normale dagelijkse run (alleen als dailyRunEnabled = true)
//   npm run fetch:trendtrack -- --test  → hele kleine test (max ~6 credits), schrijft alleen
//                                         data/trendtrack/test-result.json en brandtrackers.json
//
// Zonder TRENDTRACK_API_KEY blijft alles in mock-modus (kost niets).
// De key komt alleen uit de omgeving (GitHub Secret of lokaal .env) en wordt nooit gelogd.

import { existsSync, readdirSync, unlinkSync } from "node:fs";
import type { Ad, AdsFile, AdsHistoryDay, MetaFile, SettingsConfig } from "../src/lib/types.ts";
import { dateNL, path, readJson, writeJson } from "./lib/io.ts";
import { readMeta } from "./lib/meta.ts";
import { normalizeAd, type TTAd, type TTBrandtracker, type TTTopAdRow } from "./lib/trendtrack.ts";

const TEST = process.argv.includes("--test");
try {
  if (existsSync(path(".env"))) process.loadEnvFile(path(".env"));
} catch {
  /* geen .env, prima */
}
const KEY = process.env.TRENDTRACK_API_KEY?.trim() ?? "";
const settings = readJson<SettingsConfig>("config/settings.json", {} as SettingsConfig);
const cfg = settings.trendtrack;
const today = dateNL();
const nowIso = new Date().toISOString();
const DAY = 86_400_000;

// ---------- status bijhouden ----------
function saveMeta(patch: Partial<MetaFile["trendtrack"]>, status: "ok" | "error" | "mock" | "skipped", message: string) {
  const meta = readMeta();
  meta.trendtrack = { ...meta.trendtrack, ...patch };
  const prev = meta.sources.trendtrack;
  meta.sources.trendtrack = {
    status,
    lastSuccess: status === "ok" || status === "mock" ? nowIso : prev?.lastSuccess ?? null,
    message,
  };
  meta.lastRun = nowIso;
  writeJson("data/meta.json", meta);
}

// ---------- API ----------
class TTError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

const usage = { requests: 0, rows: 0, credits: 0 };

async function tt<T>(method: "GET" | "POST", route: string, opts: { query?: Record<string, string | number | boolean | undefined>; body?: unknown } = {}, retry = true): Promise<T> {
  const url = new URL(route, cfg.baseUrl);
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, Accept: "application/json", ...(opts.body ? { "Content-Type": "application/json" } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    signal: AbortSignal.timeout(30_000),
  });
  usage.requests++;
  const cost = Number(res.headers.get("x-usage-cost") ?? res.headers.get("x-credits-used") ?? 0);
  if (Number.isFinite(cost)) usage.credits += cost;

  if (res.status === 429 && retry) {
    const wait = Math.min(30, Number(res.headers.get("retry-after") ?? 5));
    console.log(`[trendtrack] rate limit, ${wait}s wachten…`);
    await new Promise((r) => setTimeout(r, wait * 1000));
    return tt<T>(method, route, opts, false);
  }
  const json = (await res.json().catch(() => ({}))) as { error?: { code: string; message: string } } & T;
  if (!res.ok) throw new TTError(res.status, json.error?.code ?? `http_${res.status}`, json.error?.message ?? res.statusText);
  console.log(`[trendtrack] ${method} ${url.pathname} → ${res.status}, kosten ${cost} credits`);
  return json;
}

interface Usage { data: { plan?: string; total?: { remaining: number }; monthly?: { remaining: number; included: number; resetAt: string } } }
async function creditsRemaining(): Promise<number | null> {
  try {
    const u = await tt<Usage>("GET", "/v1/usage");
    return u.data?.total?.remaining ?? u.data?.monthly?.remaining ?? null;
  } catch (e) {
    console.warn("[trendtrack] /v1/usage mislukt:", (e as Error).message);
    return null;
  }
}

const rowsOf = <T>(j: { data?: T[] }): T[] => (Array.isArray(j.data) ? j.data : []);

async function listBrandtrackers(limit: number, hasNewAdsSince?: string): Promise<TTBrandtracker[]> {
  const out: TTBrandtracker[] = [];
  for (let page = 1; page <= 5 && out.length < limit; page++) {
    const pageLimit = Math.min(100, limit - out.length);
    const j = await tt<{ data: TTBrandtracker[]; pagination?: { totalPages: number } }>("GET", "/v1/brandtrackers", { query: { page, limit: pageLimit, hasNewAdsSince, sortBy: "newAdsLastDay" } });
    const rows = rowsOf(j);
    usage.rows += rows.length;
    out.push(...rows);
    if (rows.length < pageLimit || page >= (j.pagination?.totalPages ?? 1)) break;
  }
  return out;
}

async function topAds(brandtrackerId: string, limit: number): Promise<TTTopAdRow[]> {
  const j = await tt<{ data: TTTopAdRow[] }>("GET", `/v1/brandtrackers/${encodeURIComponent(brandtrackerId)}/top-ads`, { query: { sortBy: "currentRank", limit, status: "active" } });
  const rows = rowsOf(j);
  usage.rows += rows.length;
  return rows;
}

// ---------- opslag ----------
interface TrackerFile {
  updatedAt: string;
  fullListAt: string;
  brandtrackers: { id: string; name: string; facebookPageId: string; domain?: string; activeAds?: number; newAdsLast7Days?: number; lastFetchedAt?: string }[];
}

function rowToAd(row: TTTopAdRow | TTAd, source: Ad["source"], brandtrackerId: string | null): Ad | null {
  const tAd = ("ad" in row ? row.ad : row) as TTAd | undefined;
  if (!tAd?.id) return null;
  return normalizeAd(tAd, { fetchedAt: nowIso, source, brandtrackerId: brandtrackerId ?? ("brandtracker" in row ? row.brandtracker?.id : null) ?? null, rowMetrics: "metrics" in row && "currentRank" in (row.metrics ?? {}) ? (row as TTTopAdRow).metrics : undefined });
}

// ---------- hoofdprogramma ----------
async function main() {
  if (!KEY) {
    console.log("[trendtrack] Geen TRENDTRACK_API_KEY → mock-modus (voorbeelddata blijft staan, kost niets).");
    saveMeta({ mode: "mock" }, "mock", "Geen API-key: voorbeelddata");
    return;
  }
  if (!TEST && !cfg.dailyRunEnabled) {
    console.log("[trendtrack] dailyRunEnabled staat uit in config/settings.json → overgeslagen.");
    saveMeta({}, "skipped", "Dagelijkse run staat uit (settings.json → dailyRunEnabled)");
    return;
  }

  const before = await creditsRemaining();
  console.log(`[trendtrack] credits over vóór de run: ${before ?? "onbekend"}`);

  // ===== TEST: zo klein mogelijk =====
  if (TEST) {
    const trackers = await listBrandtrackers(3);
    const first = trackers[0];
    const rows = first ? await topAds(first.id, 3) : [];
    const ads = rows.map((r) => rowToAd(r, "brandtracker", first?.id ?? null)).filter((a): a is Ad => !!a);
    const after = await creditsRemaining();
    writeJson("data/trendtrack/test-result.json", {
      date: nowIso,
      creditsBefore: before,
      creditsAfter: after,
      creditsUsedByHeaders: usage.credits,
      creditsUsedByBalance: before != null && after != null ? before - after : null,
      requests: usage.requests,
      rows: usage.rows,
      brandtrackersSeen: trackers.map((t) => ({ id: t.id, name: t.name, facebookPageId: t.facebookPageId })),
      sampleAds: ads.map((a) => ({ brand: a.brand, mediaType: a.mediaType, status: a.status, daysRunning: a.daysRunning, firstSeenAt: a.firstSeenAt, hasThumbnail: !!a.thumbnailUrl, bodyStart: a.body.slice(0, 80) })),
    });
    console.log(`[trendtrack] TEST klaar: ${usage.requests} requests, ${usage.rows} rijen, ${usage.credits} credits (headers), saldo ${before} → ${after}.`);
    return;
  }

  // ===== Normale dagelijkse run =====
  const histPath = `data/ads/history/${today}.json`;
  const prevHist = readJson<AdsHistoryDay | null>(histPath, null);
  const usedToday = prevHist?.mode === "live" ? prevHist : null;
  let rowBudget = cfg.dailyMaxAds - (usedToday?.adsFetched ?? 0);
  let reqBudget = cfg.dailyMaxRequests - (usedToday?.requests ?? 0);
  if (rowBudget <= 0 || reqBudget <= 0) {
    console.log("[trendtrack] Daglimiet al bereikt → niets opgehaald.");
    saveMeta({}, "skipped", "Daglimiet bereikt");
    return;
  }
  const take = (n: number) => {
    const k = Math.max(0, Math.min(n, rowBudget));
    return k;
  };
  const spend = (rows: number) => {
    rowBudget -= rows;
    reqBudget -= 1;
  };

  const trackerFile = readJson<TrackerFile>("data/trendtrack/brandtrackers.json", { updatedAt: "", fullListAt: "", brandtrackers: [] });
  const meta = readMeta();
  const lastRun = meta.trendtrack.mode === "live" && meta.sources.trendtrack?.lastSuccess ? meta.sources.trendtrack.lastSuccess : undefined;
  const fullListDue = !trackerFile.fullListAt || Date.now() - new Date(trackerFile.fullListAt).getTime() > cfg.refreshDays * DAY;

  // 1) welke brandtrackers? Volledige lijst eens per refreshDays, anders alleen die met nieuwe ads.
  const listed = await listBrandtrackers(take(100), fullListDue ? undefined : lastRun);
  spend(listed.length);
  const known = new Map(trackerFile.brandtrackers.map((b) => [b.id, b]));
  for (const t of listed) {
    known.set(t.id, { ...known.get(t.id), id: t.id, name: t.name, facebookPageId: t.facebookPageId, domain: t.domain, activeAds: t.advertising?.activeAds, newAdsLast7Days: t.advertising?.newAdsLast7Days });
  }
  const withNew = new Set(listed.filter((t) => !lastRun || (t.advertising?.newAdsLastDay ?? 1) > 0).map((t) => t.id));
  const stale = [...known.values()].filter((b) => !b.lastFetchedAt || Date.now() - new Date(b.lastFetchedAt).getTime() > cfg.refreshDays * DAY).map((b) => b.id);
  const todo = [...new Set([...withNew, ...stale])];
  console.log(`[trendtrack] ${known.size} brandtrackers bekend, ${todo.length} op te halen (nieuw: ${withNew.size}, te verversen: ${stale.length})`);

  // 2) top-ads per brandtracker
  const fetched: Ad[] = [];
  const failed: string[] = [];
  for (const id of todo) {
    if (reqBudget <= 1 || rowBudget <= 0) {
      console.log("[trendtrack] Budget op; overige brandtrackers volgende keer.");
      break;
    }
    try {
      const rows = await topAds(id, take(cfg.perBrandtrackerLimit));
      spend(rows.length);
      fetched.push(...rows.map((r) => rowToAd(r, "brandtracker", id)).filter((a): a is Ad => !!a));
      const k = known.get(id);
      if (k) k.lastFetchedAt = nowIso;
    } catch (e) {
      if (e instanceof TTError && (e.code === "insufficient_credits" || e.status === 401 || e.status === 403)) throw e;
      failed.push(known.get(id)?.name ?? id);
      console.error(`[trendtrack] brandtracker ${known.get(id)?.name ?? id} mislukt: ${(e as Error).message}`);
    }
  }

  // 3) workspace top-ads (breder beeld)
  if (cfg.workspaceTopAdsLimit > 0 && reqBudget > 1 && rowBudget > 0) {
    try {
      const j = await tt<{ data: TTTopAdRow[] }>("GET", "/v1/workspace/top-ads", { query: { sortBy: "currentRank", limit: take(cfg.workspaceTopAdsLimit) } });
      const rows = rowsOf(j);
      usage.rows += rows.length;
      spend(rows.length);
      fetched.push(...rows.map((r) => rowToAd(r, "workspace", null)).filter((a): a is Ad => !!a));
    } catch (e) {
      failed.push("workspace top-ads");
      console.error("[trendtrack] workspace top-ads mislukt:", (e as Error).message);
    }
  }

  // 4) optionele zoekopdracht (1,5 credit per ad)
  if (cfg.query.enabled && reqBudget > 1 && rowBudget > 0) {
    try {
      const j = await tt<{ data: TTAd[] }>("POST", "/v1/ads/query", {
        body: { status: "active", platforms: ["facebook"], minDaysRunning: cfg.query.minDaysRunning, sortBy: cfg.query.sortBy, order: "desc", limit: take(cfg.query.limit), ...(cfg.query.search.length ? { search: cfg.query.search, searchType: "adCopy", keywordMode: "any" } : {}) },
      });
      const rows = rowsOf(j);
      usage.rows += rows.length;
      spend(rows.length);
      fetched.push(...rows.map((r) => rowToAd(r, "query", null)).filter((a): a is Ad => !!a));
    } catch (e) {
      failed.push("ads/query");
      console.error("[trendtrack] ads/query mislukt:", (e as Error).message);
    }
  }

  // 5) samenvoegen met bestaande ads (mock-data verdwijnt bij de eerste echte run)
  const old = readJson<AdsFile>("data/ads/ads.json", { updatedAt: "", mode: "live", ads: [] });
  const firstLive = old.mode === "mock";
  if (firstLive) {
    for (const f of readdirSync(path("data/ads/history"))) {
      const h = readJson<AdsHistoryDay | null>(`data/ads/history/${f}`, null);
      if (h?.mode === "mock") unlinkSync(path(`data/ads/history/${f}`));
    }
  }
  const byId = new Map((firstLive ? [] : old.ads.filter((a) => !a.mock)).map((a) => [a.id, a]));
  const newIds: string[] = [];
  for (const a of fetched) {
    const prev = byId.get(a.id);
    if (!prev) newIds.push(a.id);
    // brandtracker-koppeling niet kwijtraken als dezelfde ad later via workspace binnenkomt
    byId.set(a.id, { ...prev, ...a, brandtrackerId: a.brandtrackerId ?? prev?.brandtrackerId ?? null });
  }
  // dagen actief bijwerken voor ads die we vandaag niet opnieuw zagen; oude gestopte ads opruimen
  const seen = new Set(fetched.map((a) => a.id));
  const all = [...byId.values()]
    .map((a) => (seen.has(a.id) || a.status !== "active" ? a : { ...a, daysRunning: Math.max(a.daysRunning, Math.round((Date.now() - new Date(a.firstSeenAt).getTime()) / DAY)) }))
    .filter((a) => a.status === "active" || Date.now() - new Date(a.lastSeenAt ?? a.fetchedAt).getTime() < 180 * DAY);

  writeJson("data/ads/ads.json", { updatedAt: nowIso, mode: "live", ads: all } satisfies AdsFile);
  writeJson("data/trendtrack/brandtrackers.json", { updatedAt: nowIso, fullListAt: fullListDue ? nowIso : trackerFile.fullListAt, brandtrackers: [...known.values()].sort((a, b) => a.name.localeCompare(b.name)) } satisfies TrackerFile);

  const after = await creditsRemaining();
  const hist: AdsHistoryDay = {
    date: today,
    mode: "live",
    newAdIds: [...(usedToday?.newAdIds ?? []), ...newIds],
    activeCount: all.filter((a) => a.status === "active").length,
    requests: (usedToday?.requests ?? 0) + usage.requests,
    adsFetched: (usedToday?.adsFetched ?? 0) + usage.rows,
    creditsUsed: (usedToday?.creditsUsed ?? 0) + usage.credits,
  };
  writeJson(histPath, hist);

  const msg = `${fetched.length} ads opgehaald (${newIds.length} nieuw), ${usage.credits} credits${failed.length ? `; mislukt: ${failed.join(", ")}` : ""}`;
  saveMeta(
    { mode: "live", date: today, requests: hist.requests, adsFetched: hist.adsFetched, creditsUsed: hist.creditsUsed, creditsRemaining: after, dailyMaxAds: cfg.dailyMaxAds },
    failed.length && !fetched.length ? "error" : "ok",
    msg,
  );
  console.log(`[trendtrack] ${msg}. Credits over: ${after ?? "onbekend"}.`);
}

main().catch((err) => {
  const e = err as TTError;
  const hint =
    e.code === "insufficient_credits" ? "Credits op: verlaag dailyMaxAds of wacht op je maandtegoed." :
    e.status === 401 ? "API-key ongeldig of ingetrokken: vervang het GitHub Secret TRENDTRACK_API_KEY." :
    e.code === "workspace_public_api_disabled" ? "Zet in TrendTrack de publieke API aan voor je workspace." :
    "";
  console.error(`[trendtrack] fout: ${e.code ?? ""} ${e.message}. ${hint}`);
  saveMeta({}, "error", `${e.code ?? "fout"}: ${hint || e.message}`);
  if (TEST) writeJson("data/trendtrack/test-result.json", { date: nowIso, error: e.code ?? "fout", message: e.message, hint, requests: usage.requests, creditsUsedByHeaders: usage.credits });
  process.exitCode = 1;
});
