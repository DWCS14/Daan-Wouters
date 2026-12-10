// Zet een ingevuld GitHub Issue-formulier ("Nieuwe ad voor swipe file") om naar een item in data/swipe.json.
// Wordt gestart door .github/workflows/swipe.yml. Leest het issue uit GITHUB_EVENT_PATH.
import { readFileSync } from "node:fs";
import type { SwipeFile, SwipeItem, TagsConfig, WatchlistConfig } from "../src/lib/types.ts";
import { readJson, writeJson } from "./lib/io.ts";
import { parseIssueForm, safeUrl, tagNameFrom } from "./lib/issueform.ts";

interface IssueEvent {
  issue: { number: number; title: string; body: string | null; created_at: string };
}

function firstImage(s: string): string {
  return s.match(/!\[[^\]]*\]\((https:\/\/[^)\s]+)\)/)?.[1] ?? s.match(/<img[^>]+src="(https:\/\/[^"]+)"/)?.[1] ?? "";
}

const eventPath = process.env.GITHUB_EVENT_PATH;
if (!eventPath) {
  console.error("GITHUB_EVENT_PATH ontbreekt (dit script draait normaal in GitHub Actions).");
  process.exit(1);
}
const { issue } = JSON.parse(readFileSync(eventPath, "utf8")) as IssueEvent;
const f = parseIssueForm(issue.body ?? "");

const tags = readJson<TagsConfig>("config/tags.json", { hooks: [], angles: [] });
const watchlist = readJson<WatchlistConfig>("config/watchlist.json", { groups: [] });
const projects = watchlist.groups.find((g) => g.name === "Eigen projecten")?.brands.map((b) => b.name) ?? [];
const project = projects.find((p) => p.toLowerCase() === (f["project"] || "").trim().toLowerCase()) ?? "";

const format = (f["format"] || "").toLowerCase();
const item: SwipeItem = {
  id: `issue-${issue.number}`,
  createdAt: issue.created_at,
  brand: f["merk"] || issue.title.replace(/^\[swipe\]\s*/i, "").trim() || "Onbekend",
  link: safeUrl(f["link"] || ""),
  screenshotUrl: firstImage(f["screenshot"] || ""),
  format: ["video", "image", "carousel"].includes(format) ? format : "unknown",
  // "Hook-tekst" is het nieuwe label; oudere formulieren hadden "Hook"
  hook: (f["hook-tekst"] ?? f["hook"] ?? "").slice(0, 500),
  hookType: tagNameFrom(f["hook-type"] || "", tags.hooks),
  angle: tagNameFrom(f["angle"] || "", tags.angles),
  niche: f["niche"] || "",
  project,
  notes: (f["notities"] || "").slice(0, 2000),
  issueNumber: issue.number,
};

const file = readJson<SwipeFile>("data/swipe.json", { items: [] });
// voorbeelditems verdwijnen zodra je eerste echte swipe binnenkomt
const items = file.items.filter((s) => !s.mock && s.id !== item.id);
items.push(item);
items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
writeJson("data/swipe.json", { items } satisfies SwipeFile);
console.log(`Swipe toegevoegd: ${item.brand} (${item.format}) – issue #${issue.number}`);
