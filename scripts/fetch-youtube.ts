// Haalt de nieuwste video's op via de gratis YouTube-RSS (geen API-key nodig).
// Faalt één kanaal, dan blijven de oude video's van dat kanaal staan.
import type { SourcesConfig, YoutubeFile, YoutubeVideo } from "../src/lib/types.ts";
import { readJson, writeJson } from "./lib/io.ts";
import { setSourceStatus } from "./lib/meta.ts";
import { fetchFeed } from "./lib/rss.ts";

const MAX_PER_CHANNEL = 15;
const RETRY_WAITS_S = [10, 30, 60, 120];
const WAIT_FACTOR = process.env.YT_NO_WAIT ? 0 : 1; // alleen voor lokaal testen
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Gewone kanaalfeed; om en om de "uploads"-playlist van hetzelfde kanaal als reserve. */
function feedUrl(channelId: string, round: number): string {
  const q = round % 2 === 1 && channelId.startsWith("UC") ? `playlist_id=UU${channelId.slice(2)}` : `channel_id=${channelId}`;
  return `https://www.youtube.com/feeds/videos.xml?${q}`;
}

async function main() {
  const sources = readJson<SourcesConfig>("config/sources.json", { youtube: [], news: [], x: [], linkedin: [] });
  const old = readJson<YoutubeFile>("data/youtube.json", { updatedAt: "", mode: "live", videos: [] });
  const oldLive = old.videos.filter((v) => !v.mock);

  const channels = sources.youtube.filter((c) => c.enabled && c.channelId);
  const videos: YoutubeVideo[] = [];
  const reasons = new Map<string, string>(); // laatste foutmelding per kanaal

  // YouTube geeft op GitHub regelmatig tijdelijk een fout. Daarom proberen we alleen de
  // mislukte kanalen opnieuw, in rondes met steeds langere pauzes ertussen.
  let todo = channels;
  for (let round = 0; todo.length && round <= RETRY_WAITS_S.length; round++) {
    if (round > 0) {
      const wait = RETRY_WAITS_S[round - 1]!;
      console.log(`[youtube] ${todo.length} kanalen opnieuw proberen over ${wait} s (poging ${round + 1})`);
      await sleep(wait * 1000 * WAIT_FACTOR);
    }
    const again: typeof channels = [];
    for (const ch of todo) {
      try {
        const items = await fetchFeed(feedUrl(ch.channelId, round));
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

  // nog steeds mislukt: oude video's van dat kanaal blijven staan
  const failed = todo.map((ch) => `${ch.name} (${reasons.get(ch.name)})`);
  for (const ch of todo) videos.push(...oldLive.filter((v) => v.channelId === ch.channelId));

  if (channels.length && failed.length === channels.length) {
    setSourceStatus("youtube", "error", `Alle kanalen mislukt (${[...new Set(reasons.values())].join(", ")}); oude data blijft staan`);
    process.exitCode = 1;
    return;
  }

  const out: YoutubeFile = {
    updatedAt: new Date().toISOString(),
    mode: "live",
    videos: videos.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
  };
  writeJson("data/youtube.json", out);
  setSourceStatus("youtube", failed.length ? "error" : "ok", failed.length ? `Mislukt: ${failed.join(", ")}` : `${channels.length} kanalen, ${videos.length} video's`);
}

main().catch((err) => {
  console.error("[youtube] onverwachte fout:", err);
  setSourceStatus("youtube", "error", String((err as Error).message ?? err));
  process.exitCode = 1;
});
