// Zet een ingevuld GitHub Issue-formulier ("Nieuwe ad voor swipe file") om naar een item in data/swipe.json.
// Wordt gestart door .github/workflows/swipe.yml. Leest het issue uit GITHUB_EVENT_PATH.
import { readFileSync } from "node:fs";
import type { SwipeFile, SwipeItem } from "../src/lib/types.ts";
import { readJson, writeJson } from "./lib/io.ts";

interface IssueEvent {
  issue: { number: number; title: string; body: string | null; created_at: string };
}

/** Leest de secties "### Label\n\nwaarde" uit de issue-tekst. */
export function parseIssueForm(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  const parts = body.replace(/\r\n/g, "\n").split(/^### /m).slice(1);
  for (const part of parts) {
    const nl = part.indexOf("\n");
    const label = part.slice(0, nl).trim().toLowerCase();
    const value = part.slice(nl + 1).trim();
    // GitHub vult lege velden met "_No response_" en een niet-gekozen dropdown met "None"
    out[label] = value === "_No response_" || value === "None" ? "" : value;
  }
  return out;
}

function firstImage(s: string): string {
  return s.match(/!\[[^\]]*\]\((https:\/\/[^)\s]+)\)/)?.[1] ?? s.match(/<img[^>]+src="(https:\/\/[^"]+)"/)?.[1] ?? "";
}

function safeUrl(s: string): string {
  const u = s.trim().split(/\s/)[0] ?? "";
  return /^https?:\/\//i.test(u) ? u : "";
}

const eventPath = process.env.GITHUB_EVENT_PATH;
if (!eventPath) {
  console.error("GITHUB_EVENT_PATH ontbreekt (dit script draait normaal in GitHub Actions).");
  process.exit(1);
}
const { issue } = JSON.parse(readFileSync(eventPath, "utf8")) as IssueEvent;
const f = parseIssueForm(issue.body ?? "");

const format = (f["format"] || "").toLowerCase();
const item: SwipeItem = {
  id: `issue-${issue.number}`,
  createdAt: issue.created_at,
  brand: f["merk"] || issue.title.replace(/^\[swipe\]\s*/i, "").trim() || "Onbekend",
  link: safeUrl(f["link"] || ""),
  screenshotUrl: firstImage(f["screenshot"] || ""),
  format: ["video", "image", "carousel"].includes(format) ? format : "unknown",
  hook: (f["hook"] || "").slice(0, 500),
  angle: f["angle"] === "Anders" ? "" : f["angle"] || "",
  niche: f["niche"] || "",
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
