// Haalt de nieuwste video's op via de gratis YouTube-RSS (geen API-key nodig).
// Faalt één kanaal, dan blijven de oude video's van dat kanaal staan.
import type { SourcesConfig, YoutubeFile, YoutubeVideo } from "../src/lib/types.ts";
import { readJson, writeJson } from "./lib/io.ts";
import { setSourceStatus } from "./lib/meta.ts";
import { fetchFeed } from "./lib/rss.ts";

const MAX_PER_CHANNEL = 15;

async function main() {
  const sources = readJson<SourcesConfig>("config/sources.json", { youtube: [], news: [], x: [], linkedin: [] });
  const old = readJson<YoutubeFile>("data/youtube.json", { updatedAt: "", mode: "live", videos: [] });
  const oldLive = old.videos.filter((v) => !v.mock);

  const channels = sources.youtube.filter((c) => c.enabled && c.channelId);
  const videos: YoutubeVideo[] = [];
  const failed: string[] = [];

  for (const ch of channels) {
    try {
      const items = await fetchFeed(`https://www.youtube.com/feeds/videos.xml?channel_id=${ch.channelId}`);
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
      failed.push(ch.name);
      console.error(`[youtube] ${ch.name} mislukt: ${(err as Error).message} (oude video's blijven staan)`);
      videos.push(...oldLive.filter((v) => v.channelId === ch.channelId));
    }
  }

  if (channels.length && failed.length === channels.length) {
    setSourceStatus("youtube", "error", "Alle kanalen mislukt; oude data blijft staan");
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
