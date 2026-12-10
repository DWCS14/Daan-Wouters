// Leest RSS- en Atom-feeds (YouTube gebruikt Atom, de meeste blogs RSS).
import { XMLParser } from "fast-xml-parser";

export interface FeedItem {
  id: string;
  title: string;
  link: string;
  published: string; // ISO
  summary: string;
  thumbnail: string;
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", textNodeName: "#text", processEntities: true, htmlEntities: true });

const arr = <T>(x: T | T[] | undefined): T[] => (x == null ? [] : Array.isArray(x) ? x : [x]);
const text = (x: unknown): string => {
  if (x == null) return "";
  if (typeof x === "string" || typeof x === "number") return String(x);
  if (typeof x === "object" && "#text" in (x as Record<string, unknown>)) return String((x as Record<string, unknown>)["#text"]);
  return "";
};

export function stripHtml(s: string, max = 280): string {
  const t = s
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#8217;|&rsquo;/g, "’")
    .replace(/&#8230;|&hellip;/g, "…")
    .replace(/&#\d+;/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t;
}

function toIso(d: string): string {
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? new Date().toISOString() : t.toISOString();
}

export async function fetchFeed(url: string, timeoutMs = 20_000): Promise<FeedItem[]> {
  const res = await fetch(url, {
    headers: { "user-agent": "trendtracker-rss/1.0 (+persoonlijke RSS-lezer)", accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = await res.text();
  const doc = parser.parse(xml);

  if (doc.feed) {
    // Atom (o.a. YouTube)
    return arr(doc.feed.entry).map((e: Record<string, any>) => {
      const links = arr(e.link);
      const alt = links.find((l: any) => !l["@_rel"] || l["@_rel"] === "alternate") ?? links[0];
      const group = e["media:group"] ?? {};
      return {
        id: text(e["yt:videoId"]) || text(e.id),
        title: stripHtml(text(e.title), 300),
        link: alt?.["@_href"] ?? "",
        published: toIso(text(e.published) || text(e.updated)),
        summary: stripHtml(text(e.summary) || text(e.content) || text(group["media:description"])),
        thumbnail: group["media:thumbnail"]?.["@_url"] ?? "",
      };
    });
  }
  if (doc.rss?.channel) {
    return arr(doc.rss.channel.item).map((i: Record<string, any>) => ({
      id: text(i.guid) || text(i.link),
      title: stripHtml(text(i.title), 300),
      link: text(i.link),
      published: toIso(text(i.pubDate) || text(i["dc:date"])),
      summary: stripHtml(text(i.description) || text(i["content:encoded"])),
      thumbnail: i["media:content"]?.["@_url"] ?? i["media:thumbnail"]?.["@_url"] ?? i.enclosure?.["@_url"] ?? "",
    }));
  }
  throw new Error("Geen RSS- of Atom-feed herkend");
}

/** true als de tekst een van de trefwoorden bevat (aan het begin van een woord). */
export function matchesKeywords(s: string, keywords?: string[]): boolean {
  if (!keywords?.length) return true;
  return keywords.some((k) => new RegExp(`(^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i").test(s));
}
