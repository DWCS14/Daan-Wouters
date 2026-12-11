// Draait alle ophaal-scripts na elkaar, elk in een eigen proces.
// Een kapotte bron stopt de rest dus niet; aan het eind zie je een overzicht.
import { spawnSync } from "node:child_process";
import { dateNL, path, writeJson } from "./lib/io.ts";
import { readMeta } from "./lib/meta.ts";

const SCRIPTS = [
  { name: "YouTube", file: "scripts/fetch-youtube.ts" },
  { name: "Nieuws", file: "scripts/fetch-news.ts" },
  { name: "TrendTrack", file: "scripts/fetch-trendtrack.ts" },
  { name: "Meta Ad Library", file: "scripts/fetch-meta-adlib.ts" },
];

const tsxCli = path("node_modules", "tsx", "dist", "cli.mjs");
const results: { name: string; ok: boolean }[] = [];

for (const s of SCRIPTS) {
  console.log(`\n=== ${s.name} ===`);
  const r = spawnSync(process.execPath, [tsxCli, path(s.file)], { stdio: "inherit", timeout: 5 * 60_000 });
  results.push({ name: s.name, ok: r.status === 0 });
}

if (process.env.SCHEDULED === "1") {
  const meta = readMeta();
  meta.lastScheduledDate = dateNL();
  writeJson("data/meta.json", meta);
}

console.log("\n=== Overzicht ===");
for (const r of results) console.log(`${r.ok ? "✅" : "⚠️ "} ${r.name}${r.ok ? "" : " – mislukt, oude data blijft staan (zie log hierboven)"}`);
// Altijd exit 0: een mislukte bron mag de commit van de andere bronnen niet tegenhouden.
