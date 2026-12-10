// Verwerkt het testformulier ("Nieuwe creative-test") en reacties op zo'n issue naar data/tests.json.
// Wordt gestart door .github/workflows/tests.yml. Leest het event uit GITHUB_EVENT_PATH.
//
// - Nieuw issue  → nieuwe test (status uit het formulier, standaard "idee").
// - Reactie      → test bijwerken. Voorbeelden van een reactie:
//       live
//   of
//       status: afgerond
//       resultaat: POV won op hookrate
//       spend: 450
//       ctr: 1,9
//       cpa: 11,20
//       roas: 2,4
//       les: herkenbare ochtendsituatie werkt beter dan een vraag
//
// Ook titel, project, hook, angle, format, hypothese en bron zijn zo aan te passen.
//
// Schrijft voor de workflow: changed, reply, close (true/false).
import { readFileSync } from "node:fs";
import { TEST_STATUSES, type TestItem, type TestsFile, type TestStatus, type WatchlistConfig, type TagsConfig } from "../src/lib/types.ts";
import { readJson, writeJson } from "./lib/io.ts";
import { sameTitle } from "../src/lib/match.ts";
import { parseIssueForm, setOutput, tagNameFrom } from "./lib/issueform.ts";

interface GhIssue { number: number; title: string; body: string | null; created_at: string; state: string }
interface GhEvent { issue: GhIssue; comment?: { body: string; created_at: string } }

const STATUS_ALIAS: Record<string, TestStatus> = {
  idee: "idee", gemaakt: "gemaakt", klaar: "afgerond", live: "live", afgerond: "afgerond", geschrapt: "geschrapt",
  done: "afgerond", stop: "geschrapt", gestopt: "geschrapt", geannuleerd: "geschrapt",
};
const FINAL: TestStatus[] = ["afgerond", "geschrapt"];

const watchlist = readJson<WatchlistConfig>("config/watchlist.json", { groups: [] });
const tags = readJson<TagsConfig>("config/tags.json", { hooks: [], angles: [] });
const projects = watchlist.groups.find((g) => g.name === "Eigen projecten")?.brands.map((b) => b.name) ?? [];

function toStatus(s: string): TestStatus | null {
  return STATUS_ALIAS[s.trim().toLowerCase().replace(/[^a-z]/g, "")] ?? null;
}

/** "€ 1.250,50" → 1250.5 · "1,9%" → 1.9 · leeg/onzin → null */
export function toNumber(s: string): number | null {
  let t = s.replace(/[^\d.,-]/g, "");
  if (!t) return null;
  if (t.includes(",") && t.includes(".")) t = t.lastIndexOf(",") > t.lastIndexOf(".") ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else t = t.replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function projectFrom(choice: string, ...texts: string[]): string {
  const hit = projects.find((p) => p.toLowerCase() === choice.toLowerCase());
  if (hit) return hit;
  const all = texts.join(" ").toLowerCase();
  return projects.find((p) => all.includes(p.toLowerCase())) ?? "algemeen";
}

const angleFrom = (choice: string) => tagNameFrom(choice, tags.angles);
const hookTypeFrom = (choice: string) => tagNameFrom(choice, tags.hooks);

const KEYS = ["status", "resultaat", "spend", "ctr", "cpa", "roas", "les", "titel", "project", "hook", "hooktype", "angle", "format", "hypothese", "bron"] as const;
const MULTILINE: Key[] = ["resultaat", "les", "hook", "hypothese"];
type Key = (typeof KEYS)[number];

/** Leest "sleutel: waarde"-regels uit een reactie. Regels zonder sleutel horen bij de vorige tekst. */
export function parseComment(body: string): Partial<Record<Key, string>> {
  const out: Partial<Record<Key, string>> = {};
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  let last: Key | null = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^\**([a-zA-Z-]+)\**\s*[:=]\s*(.*)$/);
    const key = m?.[1]?.toLowerCase().replace(/-/g, "") as Key | undefined; // "hook-type" → "hooktype"
    if (m && key && (KEYS as readonly string[]).includes(key)) {
      out[key] = m[2]!.trim();
      last = key;
    } else if (!last && toStatus(line)) {
      out.status = line; // reactie is alleen een statuswoord, bijv. "live"
      last = "status";
    } else if (last && MULTILINE.includes(last)) {
      out[last] = `${out[last]}\n${line}`.trim();
    }
  }
  return out;
}

const eventPath = process.env.GITHUB_EVENT_PATH;
if (!eventPath) {
  console.error("GITHUB_EVENT_PATH ontbreekt (dit script draait normaal in GitHub Actions).");
  process.exit(1);
}
const ev = JSON.parse(readFileSync(eventPath, "utf8")) as GhEvent;
const { issue } = ev;
const id = `test-issue-${issue.number}`;
const file = readJson<TestsFile>("data/tests.json", { items: [] });
const now = new Date().toISOString();
const HELP =
  "**Bijwerken?** Reageer op dit issue met alleen een status (`idee`, `gemaakt`, `live`, `afgerond` of `geschrapt`), " +
  "of met regels zoals:\n\n```\nstatus: afgerond\nresultaat: POV won op hookrate\nspend: 450\nctr: 1,9\ncpa: 11,20\nroas: 2,4\nles: wat je hiervan leert\n```\n\n" +
  "Ook aan te passen: `titel:`, `project:`, `hook:`, `hook-type:`, `angle:`, `format:`, `hypothese:` en `bron:`.";

if (!ev.comment) {
  // ---------- nieuw issue ----------
  const f = parseIssueForm(issue.body ?? "");
  const titel = (f["titel"] || issue.title.replace(/^\[test\]\s*/i, "")).trim().slice(0, 140) || "Zonder titel";
  const format = (f["format"] || "").toLowerCase();
  const item: TestItem = {
    id,
    createdAt: issue.created_at,
    updatedAt: now,
    project: projectFrom(f["project"] || "", titel, f["hook-tekst"] ?? f["hook"] ?? "", f["hypothese"] || ""),
    titel,
    hook: (f["hook-tekst"] ?? f["hook"] ?? "").slice(0, 500),
    hookType: hookTypeFrom(f["hook-type"] || ""),
    angle: angleFrom(f["angle"] || ""),
    format: ["video", "image", "carousel", "ugc"].includes(format) ? format : "",
    hypothese: (f["hypothese"] || "").slice(0, 2000),
    bron: (f["bron"] || "eigen idee").slice(0, 200),
    status: toStatus(f["status"] || "") ?? "idee",
    resultaat: { tekst: "", spend: null, ctr: null, cpa: null, roas: null },
    les: "",
    issueNumber: issue.number,
  };
  // Was dit al een idee uit de briefing (zonder issue)? Dan wordt dat idee deze test, niet een dubbele.
  const idea = file.items.find((t) => !t.mock && t.issueNumber == null && t.project === item.project && sameTitle(t.titel, item.titel));
  if (idea) {
    item.createdAt = idea.createdAt;
    if (!f["bron"]) item.bron = idea.bron;
    console.log(`Gekoppeld aan bestaand idee ${idea.id}`);
  }
  // voorbeeldtests verdwijnen zodra je eerste echte test binnenkomt
  const items = file.items.filter((t) => !t.mock && t.id !== id && t !== idea);
  items.push(item);
  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  writeJson("data/tests.json", { items } satisfies TestsFile);
  console.log(`Test toegevoegd: ${item.titel} (${item.project}, ${item.status})`);
  await setOutput("changed", "true");
  await setOutput("close", FINAL.includes(item.status) ? "true" : "false");
  await setOutput("reply", `✅ Test opgeslagen als **${item.status}** voor **${item.project}**. Over een paar minuten staat hij op de pagina Tests.\n\n${HELP}`);
} else {
  // ---------- reactie: test bijwerken ----------
  const item = file.items.find((t) => t.id === id);
  const c = parseComment(ev.comment.body);
  if (!item) {
    await setOutput("changed", "false");
    await setOutput("reply", "⚠️ Ik kan deze test niet vinden in data/tests.json. Is het issue gemaakt met het testformulier?");
  } else if (!Object.keys(c).length) {
    console.log("Geen bijwerking in deze reactie gevonden; niets gedaan.");
    await setOutput("changed", "false");
  } else {
    const changes: string[] = [];
    if (c.status !== undefined) {
      const s = toStatus(c.status);
      if (s) { item.status = s; changes.push(`status → **${s}**`); }
      else changes.push(`⚠️ status "${c.status}" niet herkend (kies uit ${TEST_STATUSES.join(", ")})`);
    }
    if (c.resultaat !== undefined) { item.resultaat.tekst = c.resultaat.slice(0, 2000); changes.push("resultaat"); }
    for (const k of ["spend", "ctr", "cpa", "roas"] as const) {
      if (c[k] !== undefined) { item.resultaat[k] = toNumber(c[k]!); changes.push(`${k.toUpperCase()} ${item.resultaat[k] ?? "leeg"}`); }
    }
    if (c.les !== undefined) { item.les = c.les.slice(0, 2000); changes.push("les"); }
    if (c.titel) { item.titel = c.titel.slice(0, 140); changes.push(`titel → "${item.titel}"`); }
    if (c.project !== undefined) { item.project = projectFrom(c.project); changes.push(`project → ${item.project}`); }
    if (c.hook !== undefined) { item.hook = c.hook.slice(0, 500); changes.push("hook"); }
    if (c.hooktype !== undefined) { item.hookType = hookTypeFrom(c.hooktype); changes.push(`hook-type → ${item.hookType || "leeg"}`); }
    if (c.angle !== undefined) { item.angle = angleFrom(c.angle); changes.push(`angle → ${item.angle || "leeg"}`); }
    if (c.format !== undefined) {
      const f = c.format.trim().toLowerCase();
      item.format = ["video", "image", "carousel", "ugc"].includes(f) ? f : "";
      changes.push(`format → ${item.format || "leeg"}`);
    }
    if (c.hypothese !== undefined) { item.hypothese = c.hypothese.slice(0, 2000); changes.push("hypothese"); }
    if (c.bron !== undefined) { item.bron = c.bron.slice(0, 200); changes.push("bron"); }
    item.updatedAt = now;
    writeJson("data/tests.json", file);
    console.log(`Test ${id} bijgewerkt: ${changes.join(", ")}`);
    const hint = item.status === "afgerond" && !item.les ? "\n\nTip: voeg nog een `les:` toe, dan verschijnt hij bovenaan bij Lessen." : "";
    await setOutput("changed", "true");
    await setOutput("close", FINAL.includes(item.status) ? "true" : "false");
    await setOutput("reply", `✅ Bijgewerkt: ${changes.join(", ")}.${hint}`);
  }
}
