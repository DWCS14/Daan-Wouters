// Meta Ad Library: types en het omzetten van een ads_archive-resultaat naar het bestaande Ad-type.
import type { Ad } from "../../src/lib/types.ts";

const DAY = 86_400_000;

export interface ArchiveAd {
  id: string;
  page_id?: string;
  page_name?: string;
  ad_creative_bodies?: string[];
  ad_delivery_start_time?: string;
  ad_delivery_stop_time?: string;
  publisher_platforms?: string[];
  eu_total_reach?: number;
  ad_snapshot_url?: string;
}

export function toAd(a: ArchiveAd, brandName: string, fetchedAt: string): Ad {
  const start = a.ad_delivery_start_time ? new Date(a.ad_delivery_start_time) : new Date(fetchedAt);
  const stop = a.ad_delivery_stop_time ? new Date(a.ad_delivery_stop_time) : null;
  const active = !stop || stop.getTime() >= Date.now() - DAY;
  const end = active ? Date.now() : stop!.getTime();
  return {
    id: `meta_${a.id}`,
    brand: brandName || a.page_name || "Onbekend",
    facebookPageId: a.page_id ?? "",
    brandLogoUrl: "",
    brandtrackerId: null,
    platform: "facebook",
    status: active ? "active" : "inactive",
    mediaType: "unknown", // de Ad Library API geeft geen format terug
    title: "",
    body: (a.ad_creative_bodies?.[0] ?? "").slice(0, 2000),
    callToAction: "",
    firstSeenAt: start.toISOString(),
    lastSeenAt: active ? null : stop!.toISOString(),
    daysRunning: Math.max(0, Math.round((end - start.getTime()) / DAY)),
    reach: typeof a.eu_total_reach === "number" ? a.eu_total_reach : null,
    duplicates: null,
    thumbnailUrl: "",
    mediaUrl: "",
    landingPageUrl: "",
    landingPageDomain: "",
    adLibraryUrl: `https://www.facebook.com/ads/library/?id=${encodeURIComponent(a.id)}`,
    fetchedAt,
    source: "meta-adlib",
  };
}
