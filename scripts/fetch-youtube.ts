// Haalt de nieuwste video's op.
//
//   npm run fetch:youtube               → alle kanalen
//   npm run fetch:youtube -- --missing  → alleen kanalen die vandaag nog niet gelukt zijn
//
// Met YOUTUBE_API_KEY (gratis, GitHub Secret) gaat het via de officiële YouTube Data API.
// Zonder key, of als de API faalt, via de gratis RSS-feed. Die feed geeft 's ochtends soms
// urenlang HTTP 503; daarom probeert fetch-data.yml de gemiste kanalen later op de dag opnieuw.
// Faalt één kanaal, dan blijven de oude video's van dat kanaal staan.
import { existsSync } from "node:fs";
import type { SourcesConfig, YoutubeFile, YoutubeVideo } from "../src/lib/types.ts";
import { dateNL, path, readJson, writeJson } from "./lib/io.ts";
import { setSourceStatus } from "./lib/meta.ts";
import { fetchFeed } from "./lib/rss.ts";
import { fetchUploads } from "./lib/youtubeApi.ts";

try {
  if (existsSync(path(".env"))) process.loadEnvFile(path(".env"));
} catch {
  /* geen .env, prima */
}
const API_KEY = process.env.YOUTUBE_API_KEY?.trim() ?? "";
const ONLY_MISSING = process.argv.includes("--missing");
const MAX_PER_CHANNEL = 15;
const RETRY_WAITS_S = [15, 45];
const MAX_RETRY_MS = 150_000; // daarna geen nieuwe ronde meer (run-all.ts stopt een script na 5 minuten)
const WAIT_FACTOR = process.env.YT_NO_WAIT ? 0 : 1; // alleen voor lokaal testen
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Gewone kanaalfeed; om en om de "uploads"-playlist van hetzelfde kanaal als reserve. */
function feedUrl(channelId: string, round: number): string {
  const q = round % 2 === 1 && channelId.startsWith("UC") ? `playlist_id=UU${channelId.slice(2)}` : `channel_id=${channelId}`;
  return `https://www.youtube.com/feeds/videos.xml?${q}`;
}

/** Eerst de officiële API (als er een key is), anders of bij een fout de RSS-feed. */
async function fetchChannel(channelId: string, round: number) {
  if (API_KEY && channelId.startsWith("UC")) {
    try {
      return await fetchUploads(channelId, API_KEY, MAX_PER_CHANNEL);
    } catch (err) {
      console.error(`[youtube] API mislukt (${(err as Error).message}), nu via RSS`);
    }
  }
  return fetchFeed(feedUrl(channelId, round), 10_000);
}

async function main() {
  const sources = readJson<SourcesConfig>("config/sources.json", { youtube: [], news: [], x: [], linkedin: [] });
  const old = readJson<YoutubeFile>("data/youtube.json", { updatedAt: "", mode: "live", videos: [] });
  const oldLive = old.videos.filter((v) => !v.mock);

  const channels = sources.youtube.filter((c) => c.enabled && c.channelId);
  const fetchedAt: Record<string, string> = { ...old.fetchedAt }; // per kanaal: laatste keer gelukt
  const doneToday = (id: string) => Boolean(fetchedAt[id]) && dateNL(new Date(fetchedAt[id]!)) === dateNL();
  const start = Date.now();
  const videos: YoutubeVideo[] = [];
  const reasons = new Map<string, string>(); // laatste foutmelding per kanaal

  // Een korte storing vangen we hier op door de mislukte kanalen nog een paar keer te proberen.
  const wanted = ONLY_MISSING ? channels.filter((c) => !doneToday(c.channelId)) : channels;
  let todo = wanted;
  for (let round = 0; todo.length && round <= RETRY_WAITS_S.length; round++) {
    if (round > 0) {
      if (Date.now() - start > MAX_RETRY_MS) break;
      const wait = RETRY_WAITS_S[round - 1]!;
      console.log(`[youtube] ${todo.length} kanalen opnieuw proberen over ${wait} s (poging ${round + 1})`);
      await sleep(wait * 1000 * WAIT_FACTOR);
    }
    const again: typeof channels = [];
    for (const ch of todo) {
      try {
        const items = await fetchChannel(ch.channelId, round);
        if (!items.length) throw new Error("lege feed");
        videos.push(
          ...items.slice(0, MAX_PER_CHANNEL).map((i) => ({
            id: i.id,
            channelName: ch.name,
            channelId: ch.channelId,
            favorite: ch.favorite,
            title: i.title,
            url: i.link || `https://www.youtube.com/watch?v=${i.id}`,
            thumbnailUrl: i.thumbnail,
            publishedAt: i.published,
          })),
        );
        fetchedAt[ch.channelId] = new Date().toISOString();
        console.log(`[youtube] ${ch.name}: ${items.length} video's`);
      } catch (err) {
        reasons.set(ch.name, (err as Error).message);
        console.error(`[youtube] ${ch.name} mislukt: ${(err as Error).message}`);
        again.push(ch);
      }
      await sleep(500 * WAIT_FACTOR); // niet alles tegelijk op YouTube afvuren
    }
    todo = again;
  }

  // niet (opnieuw) opgehaald: oude video's van dat kanaal blijven staan
  const failed = todo.map((ch) => `${ch.name} (${reasons.get(ch.name)})`);
  const kept = channels.filter((ch) => todo.includes(ch) || !wanted.includes(ch));
  for (const ch of kept) videos.push(...oldLive.filter((v) => v.channelId === ch.channelId));

  if (failed.length && failed.length === wanted.length && failed.length === channels.length) {
    setSourceStatus("youtube", "error", `Alle kanalen mislukt (${[...new Set(reasons.values())].join(", ")}); oude data blijft staan`);
    process.exitCode = 1;
    return;
  }

  const out: YoutubeFile = {
    updatedAt: new Date().toISOString(),
    mode: "live",
    fetchedAt,
    videos: videos.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
  };
  writeJson("data/youtube.json", out);
  setSourceStatus("youtube", failed.length ? "error" : "ok", failed.length ? `Vandaag nog niet gelukt: ${failed.join(", ")}. Oude video's blijven staan.` : `${channels.length} kanalen, ${videos.length} video's`);
}

main().catch((err) => {
  console.error("[youtube] onverwachte fout:", err);
  setSourceStatus("youtube", "error", String((err as Error).message ?? err));
  process.exitCode = 1;
});
