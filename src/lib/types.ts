// Gedeelde datatypes: gebruikt door de site én door de scripts in /scripts.

export type MediaType = "video" | "image" | "carousel" | "unknown";
export type AdStatus = "active" | "inactive" | "unknown";
export type AdSource = "brandtracker" | "workspace" | "query" | "meta-adlib" | "mock";

/** Eén advertentie zoals wij hem opslaan in data/ads/ads.json (genormaliseerd uit TrendTrack). */
export interface Ad {
  id: string;
  brand: string;
  facebookPageId: string;
  brandLogoUrl: string;
  brandtrackerId: string | null;
  platform: "facebook";
  status: AdStatus;
  mediaType: MediaType;
  title: string;
  body: string;
  callToAction: string;
  firstSeenAt: string; // ISO-datum: startdatum zoals TrendTrack hem zag
  lastSeenAt: string | null; // null = nog actief
  daysRunning: number;
  reach: number | null;
  duplicates: number | null;
  thumbnailUrl: string;
  mediaUrl: string;
  landingPageUrl: string;
  landingPageDomain: string;
  adLibraryUrl: string;
  fetchedAt: string;
  source: AdSource;
  mock?: boolean;
}

export interface AdsFile {
  updatedAt: string;
  mode: "mock" | "live";
  ads: Ad[];
}

export interface AdsHistoryDay {
  date: string;
  mode: "mock" | "live";
  newAdIds: string[];
  activeCount: number;
  requests: number;
  adsFetched: number;
  creditsUsed: number;
}

export interface YoutubeVideo {
  id: string;
  channelName: string;
  channelId: string;
  favorite: boolean;
  title: string;
  url: string;
  thumbnailUrl: string;
  publishedAt: string;
  mock?: boolean;
}

export interface YoutubeFile {
  updatedAt: string;
  mode: "mock" | "live";
  fetchedAt?: Record<string, string>; // per channelId: laatste keer dat ophalen lukte
  videos: YoutubeVideo[];
}

export interface NewsItem {
  id: string;
  source: string;
  title: string;
  url: string;
  publishedAt: string;
  summary: string;
  mock?: boolean;
}

export interface NewsFile {
  updatedAt: string;
  mode: "mock" | "live";
  items: NewsItem[];
}

export interface SwipeItem {
  id: string;
  createdAt: string;
  brand: string;
  link: string;
  screenshotUrl: string;
  format: MediaType | string;
  hook: string; // hook-tekst
  hookType?: string; // naam uit config/tags.json (hooks), of leeg / oude vrije tekst
  angle: string;
  niche: string;
  project?: string; // eigen project waarvoor dit inspiratie is, of leeg
  notes: string;
  issueNumber: number | null;
  mock?: boolean;
}

export interface SwipeFile {
  items: SwipeItem[];
}

export const TEST_STATUSES = ["idee", "gemaakt", "live", "afgerond", "geschrapt"] as const;
export type TestStatus = (typeof TEST_STATUSES)[number];
export const TEST_FORMATS = ["video", "image", "carousel", "ugc"] as const;

/** Eén creative-test: van idee tot les. Opgeslagen in data/tests.json. */
export interface TestItem {
  id: string;
  createdAt: string;
  updatedAt: string;
  project: string; // naam uit "Eigen projecten" in config/watchlist.json, of "algemeen"
  titel: string;
  hook: string; // hook-tekst
  hookType?: string; // naam uit config/tags.json (hooks), of leeg
  angle: string; // naam uit config/tags.json (angles), of leeg
  format: string; // video | image | carousel | ugc
  hypothese: string;
  bron: string; // bijv. "briefing 2026-12-10", "swipe issue-1" of "eigen idee"
  status: TestStatus;
  resultaat: {
    tekst: string;
    spend: number | null;
    ctr: number | null;
    cpa: number | null;
    roas: number | null;
  };
  les: string;
  issueNumber: number | null;
  mock?: boolean;
}

export interface TestsFile {
  items: TestItem[];
}

export type SourceStatus = "ok" | "error" | "mock" | "skipped";

export interface MetaFile {
  lastRun: string;
  lastScheduledDate?: string; // datum (NL) van de laatste geplande ochtendrun
  sources: Record<string, { status: SourceStatus; lastSuccess: string | null; message?: string }>;
  trendtrack: {
    mode: "mock" | "live";
    date: string;
    requests: number;
    adsFetched: number;
    creditsUsed: number;
    creditsRemaining: number | null;
    dailyMaxAds: number;
  };
  metaAdLibrary?: {
    mode: "mock" | "live";
    date: string;
    requests: number;
    adsFetched: number;
    brands: number;
    tokenExpiresAt: string | null; // ISO; null = verloopt niet of onbekend
    dataAccessExpiresAt: string | null;
    tokenCheckedAt: string | null;
  };
}

// ---------- config ----------

export interface TagRule {
  id: string;
  name: string;
  color: string;
  scope: "opening" | "full";
  keywords: string[];
  patterns: string[];
}

export interface TagsConfig {
  hooks: TagRule[];
  angles: TagRule[];
}

export interface WatchBrand {
  name: string;
  niche?: string;
  land?: string;
  website?: string;
  facebookPageId?: string;
  trendtrackBrandtrackerId?: string;
  concurrenten?: WatchBrand[];
  voorstel?: boolean;
  todo?: string;
}

export interface WatchGroup {
  id: string;
  name: string;
  brands: WatchBrand[];
}

export interface WatchlistConfig {
  groups: WatchGroup[];
}

export interface SourcesConfig {
  youtube: { name: string; channelId: string; handle?: string; favorite: boolean; enabled: boolean }[];
  news: { name: string; url: string; feedUrl: string; enabled: boolean; keywords?: string[] }[];
  x: { handle: string; category: string; enabled: boolean; note?: string }[];
  linkedin: { name: string; profileUrl: string; category: string; enabled: boolean; note?: string }[];
}

export interface SettingsConfig {
  site: { title: string; timezone: string };
  github: { owner: string; repo: string };
  trendtrack: {
    baseUrl: string;
    dailyRunEnabled: boolean;
    refreshDays: number;
    dailyMaxRequests: number;
    dailyMaxAds: number;
    perBrandtrackerLimit: number;
    workspaceTopAdsLimit: number;
    query: { enabled: boolean; limit: number; minDaysRunning: number; sortBy: string; search: string[] };
  };
  metaAdLibrary?: {
    apiVersion: string;
    dailyRunEnabled: boolean;
    maxAdsPerBrand: number;
    activeStatus: "ALL" | "ACTIVE" | "INACTIVE";
    countries: string[];
  };
  longRunnerMinDays: number;
  newAdsWindowDays: number;
}
