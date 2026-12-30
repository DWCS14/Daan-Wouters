// Officiële YouTube Data API: nieuwste uploads van een kanaal (1 quotapunt per kanaal, 10.000 gratis per dag).
import type { FeedItem } from "./rss.ts";

interface PlaylistItems {
  items?: {
    snippet?: { title?: string; thumbnails?: Record<string, { url?: string }> };
    contentDetails?: { videoId?: string; videoPublishedAt?: string };
  }[];
  error?: { message?: string };
}

export async function fetchUploads(channelId: string, apiKey: string, max: number): Promise<FeedItem[]> {
  // de uploads-playlist van kanaal UCxxx heet altijd UUxxx
  const q = new URLSearchParams({ part: "snippet,contentDetails", playlistId: `UU${channelId.slice(2)}`, maxResults: String(max) });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?${q}`, {
    headers: { "x-goog-api-key": apiKey }, // in een header, zodat de key nooit in een URL of log komt
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json().catch(() => ({}))) as PlaylistItems;
  if (!res.ok) throw new Error(`HTTP ${res.status} ${body.error?.message ?? ""}`.trim().split(apiKey).join("***"));

  return (body.items ?? []).flatMap((i) => {
    const id = i.contentDetails?.videoId;
    const published = i.contentDetails?.videoPublishedAt;
    if (!id || !published) return []; // privé of verwijderd
    const t = i.snippet?.thumbnails ?? {};
    return [{ id, title: i.snippet?.title ?? "", link: `https://www.youtube.com/watch?v=${id}`, published, summary: "", thumbnail: (t.high ?? t.medium ?? t.default)?.url ?? "" }];
  });
}
