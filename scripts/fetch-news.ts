// Haalt nieuws en blogs op via RSS. Faalt een feed, dan blijven de oude berichten van die bron staan.
import { createHash } from "node:crypto";
import type { NewsFile, NewsItem, SourcesConfig } from "../src/lib/types.ts";
import { readJson, writeJson } from "./lib/io.ts";
import { setSourceStatus } from "./lib/meta.ts";
import { fetchFeed, matchesKeywords } from "./lib/rss.ts";

const KEEP_DAYS = 90;
const MAX_ITEMS = 300;

async function main() {
  const sources = readJson<SourcesConfig>("config/sources.json", { youtube: [], news: [], x: [], linkedin: [] });
  const old = readJson<NewsFile>("data/news.json", { updatedAt: "", mode: "live", items: [] });
  const oldLive = old.items.filter((n) => !n.mock);

  const feeds = sources.news.filter((f) => f.enabled && f.feedUrl);
  const items: NewsItem[] = [];
  const failed: string[] = [];

  for (const f of feeds) {
    try {
      const list = await fetchFeed(f.feedUrl);
      const kept = list.filter((i) => matchesKeywords(`${i.title} ${i.summary}`, f.keywords));
      items.push(
        ...kept.map((i) => ({
          id: createHash("sha1").update(i.link || i.id).digest("hex").slice(0, 12),
          source: f.name,
          title: i.title,
          url: i.link,
          publishedAt: i.published,
          summary: i.summary,
        })),
      );
      console.log(`[news] ${f.name}: ${list.length} berichten, ${kept.length} relevant`);
    } catch (err) {
      failed.push(f.name);
      console.error(`[news] ${f.name} mislukt: ${(err as Error).message} (oude berichten blijven staan)`);
    }
    // oudere berichten van deze bron bewaren (feeds tonen alleen de laatste ~10-50)
    items.push(...oldLive.filter((n) => n.source === f.name));
  }

  if (feeds.length && failed.length === feeds.length) {
    setSourceStatus("news", "error", "Alle feeds mislukt; oude data blijft staan");
    process.exitCode = 1;
    return;
  }

  const cutoff = Date.now() - KEEP_DAYS * 86_400_000;
  const seen = new Set<string>();
  const unique = items
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .filter((n) => {
      const key = n.url || n.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return new Date(n.publishedAt).getTime() >= cutoff;
    })
    .slice(0, MAX_ITEMS);

  const out: NewsFile = { updatedAt: new Date().toISOString(), mode: "live", items: unique };
  writeJson("data/news.json", out);
  setSourceStatus("news", failed.length ? "error" : "ok", failed.length ? `Mislukt: ${failed.join(", ")}` : `${feeds.length} feeds, ${unique.length} berichten`);
}

main().catch((err) => {
  console.error("[news] onverwachte fout:", err);
  setSourceStatus("news", "error", String((err as Error).message ?? err));
  process.exitCode = 1;
});
