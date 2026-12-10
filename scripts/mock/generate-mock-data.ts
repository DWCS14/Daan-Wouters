// Maakt realistische voorbeelddata (mock) in TrendTrack-formaat en zet die om naar /data.
// Draai met: npm run mock
// Gebruikt een vaste "seed", dus elke keer dezelfde uitkomst (relatief aan vandaag).

import { normalizeAd, type TTAd } from "../lib/trendtrack.ts";
import { dateNL, readJson, writeJson, writeText } from "../lib/io.ts";
import type {
  AdsFile, AdsHistoryDay, MetaFile, NewsFile, SourcesConfig, SwipeFile, WatchlistConfig, YoutubeFile, MediaType,
} from "../../src/lib/types.ts";

// ---------- deterministische random ----------
let seed = 42;
function rand(): number {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
const between = (a: number, b: number) => Math.floor(a + rand() * (b - a + 1));
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const NOW = new Date();
const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(NOW.getTime() - n * DAY);

// ---------- merken + context ----------
interface BrandCtx { name: string; lang: "nl" | "en"; product: string; problem: string; result: string; domain: string }

const watchlist = readJson<WatchlistConfig>("config/watchlist.json", { groups: [] });
const known: Record<string, Omit<BrandCtx, "name" | "domain">> = {
  Snoozeless: { lang: "nl", product: "de Snoozeless wekker-app", problem: "elke ochtend 5x snoozen", result: "uitgerust opstaan" },
  Hears: { lang: "nl", product: "Hears", problem: "slecht verstaan in drukke ruimtes", result: "weer alles horen" },
  "Dynamic Voetbal": { lang: "nl", product: "de Dynamic Voetbal trainingen", problem: "stilstaan in je ontwikkeling", result: "sneller en technischer spelen" },
  MyJewellery: { lang: "nl", product: "onze nieuwe sieradencollectie", problem: "sieraden die verkleuren", result: "een look die blijft stralen" },
  "Ace & Tate": { lang: "en", product: "our new frames", problem: "overpriced glasses", result: "frames you actually love" },
  "Daily Paper": { lang: "en", product: "the new drop", problem: "basic streetwear", result: "a fit with a story" },
  "Tony's Chocolonely": { lang: "nl", product: "onze reep", problem: "chocolade met een bittere bijsmaak", result: "100% slaafvrije chocolade" },
  Loavies: { lang: "nl", product: "de nieuwe collectie", problem: "niks om aan te trekken", result: "elke dag een nieuwe outfit" },
  AG1: { lang: "en", product: "AG1", problem: "afternoon energy crashes", result: "all-day energy" },
  Ridge: { lang: "en", product: "the Ridge wallet", problem: "a bulky wallet", result: "a slim pocket" },
  Huel: { lang: "en", product: "Huel", problem: "skipping lunch", result: "a complete meal in 2 minutes" },
  Manscaped: { lang: "en", product: "the Lawn Mower 5.0", problem: "nicks and cuts", result: "a smooth trim" },
  Oura: { lang: "en", product: "Oura Ring", problem: "waking up tired", result: "better sleep scores" },
  Gymshark: { lang: "en", product: "the new seamless set", problem: "leggings that slide down", result: "squat-proof confidence" },
  "Seed Health": { lang: "en", product: "DS-01 Daily Synbiotic", problem: "bloating", result: "a calmer gut" },
  "True Classic": { lang: "en", product: "True Classic tees", problem: "tees that lose their shape", result: "a perfect fit" },
};
const extra: BrandCtx[] = [
  { name: "Lumen Sleep", lang: "en", product: "the Lumen sleep mask", problem: "light waking you up", result: "deep sleep", domain: "lumensleep.example" },
  { name: "Nordic Glow", lang: "nl", product: "onze vitamine C serum", problem: "een doffe huid", result: "een stralende huid", domain: "nordicglow.example" },
  { name: "Kickstart Coffee", lang: "en", product: "mushroom coffee", problem: "coffee jitters", result: "calm focus", domain: "kickstart.example" },
  { name: "Pawly", lang: "nl", product: "ons hondenvoer", problem: "een kieskeurige hond", result: "een lege voerbak", domain: "pawly.example" },
];

const brands: BrandCtx[] = [];
for (const g of watchlist.groups) {
  for (const b of g.brands) {
    const k = known[b.name] ?? { lang: "en" as const, product: b.name, problem: "the usual problem", result: "better results" };
    brands.push({ name: b.name, domain: b.website || `${slug(b.name)}.example`, ...k });
  }
}
brands.push(...extra);

// ---------- hook- en angle-templates ----------
type Tpl = (c: BrandCtx) => string;
const hooks: Record<string, { nl: Tpl; en: Tpl; trend: number }> = {
  // trend > 0 = vaker in recente ads (stijger), < 0 = daler
  vraag: { nl: (c) => `Waarom blijf je worstelen met ${c.problem}?`, en: (c) => `Why are you still dealing with ${c.problem}?`, trend: 0 },
  statistiek: { nl: () => `87% van onze klanten merkt het verschil binnen 2 weken.`, en: () => `9 out of 10 customers noticed a difference in 14 days.`, trend: -0.6 },
  pov: { nl: (c) => `POV: je hebt eindelijk ${c.result}.`, en: (c) => `POV: you finally have ${c.result}.`, trend: 0.9 },
  "stop-scrolling": { nl: (c) => `Stop met scrollen als je last hebt van ${c.problem}.`, en: (c) => `Stop scrolling if you deal with ${c.problem}.`, trend: 0.6 },
  testimonial: { nl: () => `"Ik was sceptisch, maar dit werkt echt." ⭐⭐⭐⭐⭐`, en: () => `"I was skeptical, but this actually works." ⭐⭐⭐⭐⭐`, trend: 0.2 },
  probleem: { nl: (c) => `Ik had er genoeg van: ${c.problem}.`, en: (c) => `Tired of ${c.problem}.`, trend: 0 },
  nieuwsgierigheid: { nl: (c) => `Het geheim achter ${c.result} dat niemand vertelt.`, en: (c) => `The secret to ${c.result} nobody talks about.`, trend: 0.3 },
  vergelijking: { nl: (c) => `${c.product} vs. de rest: het eerlijke verschil.`, en: (c) => `${c.product} vs. the rest: an honest comparison.`, trend: -0.2 },
  "us-vs-them": { nl: () => `Grote merken willen niet dat je dit weet.`, en: () => `Big brands don't want you to know this.`, trend: -0.3 },
};
const angles: Record<string, { nl: Tpl; en: Tpl }> = {
  pijnpunt: { nl: (c) => `Nooit meer ${c.problem}.`, en: (c) => `No more ${c.problem}.` },
  transformatie: { nl: (c) => `Eindelijk ${c.result} – zie het resultaat in 30 dagen.`, en: (c) => `Finally, ${c.result}. See results in 30 days.` },
  "social-proof": { nl: () => `Al 50.000+ klanten gingen je voor.`, en: () => `Join 50,000+ happy customers.` },
  prijs: { nl: () => `Nu 25% korting + gratis verzending.`, en: () => `Now 25% off + free shipping.` },
  urgentie: { nl: () => `Alleen vandaag – op = op.`, en: () => `Today only – almost gone.` },
  garantie: { nl: () => `Niet goed? Geld terug binnen 60 dagen.`, en: () => `60-day money back guarantee, risk-free.` },
  autoriteit: { nl: () => `Ontwikkeld met experts en klinisch getest.`, en: () => `Developed with experts and clinically tested.` },
  founder: { nl: (c) => `Ik begon ${c.product} vanuit mijn eigen frustratie.`, en: (c) => `I started ${c.product} because nothing else worked.` },
  ugc: { nl: () => `Echte klant, mijn routine, geen filter. #ad`, en: () => `Real customer, my routine, no filter. #ad` },
};
const ctas = ["Shop now", "Learn more", "Bestel nu", "Sign up", "Get offer"];

function pickHook(ageDays: number): string {
  // recente ads (age klein) krijgen stijgers vaker, oude ads dalers vaker
  const recency = 1 - Math.min(ageDays, 120) / 120; // 1 = vandaag, 0 = 120 dagen geleden
  const entries = Object.entries(hooks).map(([k, h]) => [k, Math.max(0.15, 1 + h.trend * (recency * 2 - 1))] as const);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [k, w] of entries) { if ((r -= w) <= 0) return k; }
  return entries[0][0];
}

function pickMedia(ageDays: number): MediaType {
  const recency = 1 - Math.min(ageDays, 120) / 120;
  const video = 0.42 + recency * 0.25; // video wint terrein
  const carousel = 0.18 - recency * 0.06;
  const r = rand();
  if (r < video) return "video";
  if (r < video + carousel) return "carousel";
  return "image";
}

// ---------- ads ----------
const ttAds: { ad: TTAd; brandtrackerId: string | null }[] = [];
let n = 0;
for (const b of brands) {
  const count = between(5, 12);
  const pageId = `mock-${slug(b.name)}`;
  for (let i = 0; i < count; i++) {
    n++;
    // een paar long-runners per merk, verder vooral recente ads
    const ageDays = rand() < 0.18 ? between(45, 220) : Math.floor(Math.pow(rand(), 1.6) * 100);
    const first = daysAgo(ageDays);
    const longRunner = ageDays > 45;
    const inactive = !longRunner && ageDays > 10 && rand() < 0.35;
    const lastSeen = inactive ? daysAgo(between(0, Math.max(0, ageDays - 5))) : null;
    const days = Math.max(1, Math.round(((lastSeen ?? NOW).getTime() - first.getTime()) / DAY));
    const hookKey = pickHook(ageDays);
    const a1 = pick(Object.keys(angles));
    let a2 = pick(Object.keys(angles));
    if (a2 === a1) a2 = "social-proof";
    const body = [hooks[hookKey][b.lang](b), angles[a1][b.lang](b), angles[a2][b.lang](b)].join(" ");
    const media = pickMedia(ageDays);
    const reach = Math.round((longRunner ? 200_000 : 15_000) * (0.3 + rand() * 3));
    ttAds.push({
      brandtrackerId: null,
      ad: {
        id: `mock_${String(n).padStart(4, "0")}`,
        platform: "facebook",
        status: inactive ? "inactive" : "active",
        createdAt: first.toISOString(),
        firstSeenAt: first.toISOString(),
        lastSeenAt: lastSeen ? lastSeen.toISOString() : null,
        daysRunning: days,
        media: { type: media, thumbnailUrl: "", mediaUrl: "" },
        advertiser: { id: pageId, name: b.name, logoUrl: "", facebookPageId: pageId },
        content: {
          title: b.lang === "nl" ? `${b.name} – ${b.result}` : `${b.name} — ${b.result}`,
          body,
          callToAction: pick(ctas),
          landingPageUrl: `https://${b.domain}/`,
          landingPageDomain: b.domain,
        },
        metrics: { reach, duplicates: longRunner ? between(3, 25) : between(0, 4) },
      },
    });
  }
}

const fetchedAt = NOW.toISOString();
const ads = ttAds.map(({ ad, brandtrackerId }) => ({
  ...normalizeAd(ad, { fetchedAt, source: "mock", brandtrackerId }),
  mock: true,
}));

const adsFile: AdsFile = { updatedAt: fetchedAt, mode: "mock", ads };
const adsLive = readJson<AdsFile | null>("data/ads/ads.json", null)?.mode === "live";
if (!adsLive) writeJson("data/ads/ads.json", adsFile); // echte data nooit overschrijven

// historie: laatste 14 dagen
for (let d = 13; d >= 0 && !adsLive; d--) {
  const day = dateNL(daysAgo(d));
  const newIds = ads.filter((a) => dateNL(new Date(a.firstSeenAt)) === day).map((a) => a.id);
  const activeCount = ads.filter((a) => new Date(a.firstSeenAt) <= daysAgo(d) && (!a.lastSeenAt || new Date(a.lastSeenAt) >= daysAgo(d))).length;
  const hist: AdsHistoryDay = { date: day, mode: "mock", newAdIds: newIds, activeCount, requests: 0, adsFetched: 0, creditsUsed: 0 };
  writeJson(`data/ads/history/${day}.json`, hist);
}

// ---------- YouTube ----------
const sources = readJson<SourcesConfig>("config/sources.json", { youtube: [], news: [], x: [], linkedin: [] });
const ytTitles = [
  "How I'd structure a Meta ad account in 2027",
  "The 5 hooks that are crushing it right now",
  "Why your creatives stop working after 2 weeks",
  "I analyzed 100 winning ads – here's what they share",
  "Creative testing framework (step by step)",
  "UGC vs. founder-led ads: what converts better?",
  "Andromeda update: what changes for creative",
  "The angle bank every brand needs",
];
const yt: YoutubeFile = {
  updatedAt: fetchedAt,
  mode: "mock",
  videos: sources.youtube.flatMap((ch, ci) =>
    Array.from({ length: 3 }, (_, i) => ({
      id: `mock-yt-${ci}-${i}`,
      channelName: ch.name,
      channelId: ch.channelId || `mock-${slug(ch.name)}`,
      favorite: ch.favorite,
      title: ytTitles[(ci * 3 + i) % ytTitles.length],
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(ch.name)}`,
      thumbnailUrl: "",
      publishedAt: daysAgo(i * between(2, 6) + (ci % 3) * 0.3).toISOString(),
      mock: true,
    })),
  ).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
};
const ytLive = readJson<YoutubeFile | null>("data/youtube.json", null)?.mode === "live";
if (!ytLive) writeJson("data/youtube.json", yt); // echte data nooit overschrijven

// ---------- Nieuws ----------
const newsSeed: [string, string, string][] = [
  ["Meta for Business", "https://www.facebook.com/business/news", "Nieuwe Advantage+ instellingen voor creatives uitgerold"],
  ["Meta for Business", "https://www.facebook.com/business/news", "Updates aan de Ads Manager rapportage voor video"],
  ["Jon Loomer", "https://www.jonloomer.com/", "What the latest attribution change means for your reporting"],
  ["Jon Loomer", "https://www.jonloomer.com/", "Testing broad targeting vs. interest stacks in 2027"],
  ["Motion", "https://motionapp.com/blog", "Creative diversity is the new targeting"],
  ["Foreplay", "https://www.foreplay.co/blog", "How top brands organize their swipe files"],
  ["Social Media Today", "https://www.socialmediatoday.com/", "Meta tests new ad formats in Reels"],
  ["Search Engine Land", "https://searchengineland.com/", "Meta reports Q4 ad impressions growth"],
];
const news: NewsFile = {
  updatedAt: fetchedAt,
  mode: "mock",
  items: newsSeed.map(([source, url, title], i) => ({
    id: `mock-news-${i}`,
    source,
    title,
    url,
    publishedAt: daysAgo(i * 0.7).toISOString(),
    summary: "Voorbeeldbericht (mock). Echte nieuwsfeeds komen in fase 2.",
    mock: true,
  })),
};
const newsLive = readJson<NewsFile | null>("data/news.json", null)?.mode === "live";
if (!newsLive) writeJson("data/news.json", news); // echte data nooit overschrijven

// ---------- Swipe file ----------
const swipe: SwipeFile = {
  items: [
    { id: "swipe-mock-1", createdAt: daysAgo(1).toISOString(), brand: "AG1", link: "https://www.facebook.com/ads/library/", screenshotUrl: "", format: "video", hook: "POV: you stopped needing 3 coffees a day", angle: "Transformatie / resultaat", niche: "supplements", notes: "Sterke eerste 3 sec, tekst-overlay groot in beeld.", issueNumber: null, mock: true },
    { id: "swipe-mock-2", createdAt: daysAgo(3).toISOString(), brand: "MyJewellery", link: "https://www.facebook.com/ads/library/", screenshotUrl: "", format: "carousel", hook: "5 manieren om je oorbellen te stylen", angle: "Social proof", niche: "fashion & sieraden", notes: "Carousel als mini-tutorial, goed idee voor Hears.", issueNumber: null, mock: true },
    { id: "swipe-mock-3", createdAt: daysAgo(6).toISOString(), brand: "Ridge", link: "https://www.facebook.com/ads/library/", screenshotUrl: "", format: "video", hook: "Stop scrolling if your wallet looks like a sandwich", angle: "Pijnpunt", niche: "accessoires", notes: "Humor + duidelijk probleem.", issueNumber: null, mock: true },
    { id: "swipe-mock-4", createdAt: daysAgo(9).toISOString(), brand: "Huel", link: "https://www.facebook.com/ads/library/", screenshotUrl: "", format: "image", hook: "Huel vs. a €12 meal deal", angle: "Prijs / korting / aanbieding", niche: "food", notes: "Simpele vergelijking-tabel als static.", issueNumber: null, mock: true },
  ],
};
const swipeHasReal = (readJson<SwipeFile>("data/swipe.json", { items: [] }).items ?? []).some((s) => !s.mock);
if (!swipeHasReal) writeJson("data/swipe.json", swipe); // eigen swipes nooit overschrijven

// ---------- Meta ----------
const prevMeta = readJson<MetaFile | null>("data/meta.json", null);
const meta: MetaFile = {
  ...(prevMeta ?? {}),
  lastRun: fetchedAt,
  sources: {
    ...(prevMeta?.sources ?? {}),
    trendtrack: { status: "mock", lastSuccess: fetchedAt, message: "Geen API-key: voorbeelddata" },
    ...(ytLive ? {} : { youtube: { status: "mock" as const, lastSuccess: fetchedAt, message: "Voorbeelddata" } }),
    ...(newsLive ? {} : { news: { status: "mock" as const, lastSuccess: fetchedAt, message: "Voorbeelddata" } }),
  },
  trendtrack: { mode: "mock", date: dateNL(NOW), requests: 0, adsFetched: 0, creditsUsed: 0, creditsRemaining: null, dailyMaxAds: 200 },
};
writeJson("data/meta.json", meta);

// ---------- Voorbeeldbriefing ----------
const today = dateNL(NOW);
writeText(
  `data/briefings/${today}.md`,
  `---
date: ${today}
bronnen: [trendtrack, youtube, nieuws, x, linkedin]
voorbeeld: true
---

# Briefing ${today}

> Dit is een **voorbeeldbriefing** met mock-inhoud. Vanaf fase 6 schrijft een geplande Claude-taak hier elke ochtend de echte briefing.

## Top 3 inzichten

1. **POV-hooks blijven stijgen.** In de laatste 7 dagen gebruikt bijna een kwart van de nieuwe ads een POV-opening, vooral bij AG1 en Gymshark.
2. **Video wint terrein.** Video is nu ~65% van alle nieuwe ads; carousels dalen.
3. **Long-runners zijn bijna altijd social proof + garantie.** De 10 langstlopende ads combineren een getal ("50.000+ klanten") met een risk-free belofte.

## Ads & formats

- Ridge heeft een static (image) die al 140+ dagen loopt: vergelijkingstabel tegen "gewone" portemonnees.
- MyJewellery test 4 nieuwe carousels met styling-tips.

## Hooks & angles

- Stijgers: **POV**, **Stop scrolling**. Daler: **Statistiek / getal**.
- Angle-combinatie van de week: *pijnpunt → transformatie → garantie*.

## Experts

### X
- @TobyWalleruk: draadje over "creative volume vs. creative diversity" (voorbeeld).
- @dickiebush: tip om hooks te schrijven als nieuwskoppen (voorbeeld).

### YouTube
- Fraser Cottrell: nieuwe video over het structureren van een ad account (voorbeeld).

### LinkedIn
- Ben Heath: post over het testen van 3 angles per concept (voorbeeld).

## Platform-nieuws

- Meta rolt nieuwe Advantage+ creative-instellingen uit (voorbeeld).

## Om te testen

- [ ] Snoozeless: POV-hook "POV: je hoeft niet meer 5x te snoozen" als UGC-video.
- [ ] Hears: carousel met 3 situaties (restaurant, verjaardag, kantoor).
- [ ] Dynamic Voetbal: founder-story video van de trainer.
`,
);

console.log(`Mock-data geschreven: ${ads.length} ads, ${yt.videos.length} video's, ${news.items.length} nieuwsitems.`);
