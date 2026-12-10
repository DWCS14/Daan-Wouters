// TrendTrack API: types (volgens https://docs.trendtrack.io/docs/llms-full.txt) en omzetting
// naar ons eigen Ad-formaat. De echte API-aanroepen komen in fase 4.

import type { Ad, AdSource, AdStatus, MediaType } from "../../src/lib/types.ts";

/** Ad-object zoals TrendTrack het teruggeeft. */
export interface TTAd {
  id: string;
  collationId?: string;
  platform: "facebook";
  status: AdStatus;
  createdAt: string;
  firstSeenAt: string;
  lastSeenAt: string | null;
  daysRunning: number;
  media: { type: MediaType; thumbnailUrl: string; mediaUrl: string };
  advertiser: {
    id: string;
    name: string;
    logoUrl: string;
    facebookPageId: string;
    liveAdsCount?: number;
    reach30d?: number;
    totalReach?: number;
  };
  content: {
    title: string;
    body: string;
    transcript?: string;
    callToAction: string;
    landingPageUrl: string;
    landingPageDomain: string;
  };
  metrics: {
    reach: number;
    aggregatedReach?: number;
    estimatedSpend?: number;
    duplicates: number;
    reachDelta1d?: number;
    reachDelta7d?: number;
    reachDelta30d?: number;
  };
  audience?: { targetedCountries: string[]; mainCountry: string | null; gender: string; ageMin: number; ageMax: number };
  rank?: { positionInPage: number; currentRank: number; rankDelta: number; improvementPct: number };
  flags?: { isEuAd: boolean; isLowReach: boolean; isMediaChanged: boolean; hasPartnerBadge: boolean };
}

/** Rij uit GET /v1/brandtrackers/{id}/top-ads en GET /v1/workspace/top-ads. */
export interface TTTopAdRow {
  brandtracker?: { id: string; name: string; facebookPageId: string };
  ad: TTAd;
  metrics: { totalReach: number; duplicateCount: number; daysRunning: number; currentRank: number };
}

export interface TTBrandtracker {
  id: string;
  name: string;
  facebookPageId: string;
  avatarUrl: string;
  domain?: string;
  advertising: { activeAds: number; newAdsLastDay: number; newAdsLast7Days: number; newAdsLast30Days: number };
}

export interface TTPage<T> {
  requestId: string;
  data: T[];
  pagination?: { page: number; limit: number; total: number; totalPages: number };
}

export function adLibraryUrlForPage(facebookPageId: string, brand: string): string {
  if (facebookPageId && !facebookPageId.startsWith("mock")) {
    return `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=ALL&view_all_page_id=${encodeURIComponent(facebookPageId)}`;
  }
  return `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=ALL&q=${encodeURIComponent(brand)}&search_type=keyword_unordered`;
}

export function normalizeAd(
  tt: TTAd,
  ctx: { fetchedAt: string; source: AdSource; brandtrackerId?: string | null; rowMetrics?: TTTopAdRow["metrics"] },
): Ad {
  return {
    id: tt.id,
    brand: tt.advertiser?.name ?? "Onbekend",
    facebookPageId: tt.advertiser?.facebookPageId ?? "",
    brandLogoUrl: tt.advertiser?.logoUrl ?? "",
    brandtrackerId: ctx.brandtrackerId ?? null,
    platform: "facebook",
    status: tt.status ?? "unknown",
    mediaType: tt.media?.type ?? "unknown",
    title: tt.content?.title ?? "",
    body: tt.content?.body ?? "",
    callToAction: tt.content?.callToAction ?? "",
    firstSeenAt: tt.firstSeenAt ?? tt.createdAt,
    lastSeenAt: tt.lastSeenAt ?? null,
    daysRunning: ctx.rowMetrics?.daysRunning ?? tt.daysRunning ?? 0,
    reach: ctx.rowMetrics?.totalReach ?? tt.metrics?.reach ?? null,
    duplicates: ctx.rowMetrics?.duplicateCount ?? tt.metrics?.duplicates ?? null,
    thumbnailUrl: tt.media?.thumbnailUrl ?? "",
    mediaUrl: tt.media?.mediaUrl ?? "",
    landingPageUrl: tt.content?.landingPageUrl ?? "",
    landingPageDomain: tt.content?.landingPageDomain ?? "",
    adLibraryUrl: adLibraryUrlForPage(tt.advertiser?.facebookPageId ?? "", tt.advertiser?.name ?? ""),
    fetchedAt: ctx.fetchedAt,
    source: ctx.source,
  };
}
