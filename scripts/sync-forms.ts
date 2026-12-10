// Genereert de GitHub-formulieren (.github/ISSUE_TEMPLATE/swipe.yml en test.yml) opnieuw,
// zodat de keuzelijsten (hook-type, angle, project) altijd kloppen met config/tags.json
// en config/watchlist.json.
//
//   npm run sync-forms            → formulieren bijwerken
//   npm run sync-forms -- --check → alleen controleren (exit 1 als ze verouderd zijn)
//
// Wil je iets aan een formulier veranderen (tekst, volgorde, nieuw veld)? Doe dat HIER,
// niet in de .yml-bestanden: die worden overschreven.
import { readFileSync } from "node:fs";
import type { TagsConfig, WatchlistConfig } from "../src/lib/types.ts";
import { path, readJson, writeText } from "./lib/io.ts";

const tags = readJson<TagsConfig>("config/tags.json", { hooks: [], angles: [] });
const watchlist = readJson<WatchlistConfig>("config/watchlist.json", { groups: [] });
const projects = watchlist.groups.find((g) => g.name === "Eigen projecten")?.brands.map((b) => b.name) ?? [];

export const NO_PROJECT = "Geen project";
const hookTypes = [...tags.hooks.map((t) => t.name), "Anders"];
const angles = [...tags.angles.map((t) => t.name), "Anders"];

type Field =
  | { type: "input" | "textarea"; id: string; label: string; description?: string; placeholder?: string; required?: boolean }
  | { type: "dropdown"; id: string; label: string; description?: string; options: string[]; default?: number; required?: boolean };

interface Form {
  file: string;
  name: string;
  description: string;
  title: string;
  labels: string[];
  fields: Field[];
}

const FORMS: Form[] = [
  {
    file: ".github/ISSUE_TEMPLATE/swipe.yml",
    name: "Nieuwe ad voor swipe file",
    description: "Sla een ad op die je zelf gespot hebt. Wordt automatisch toegevoegd aan de site.",
    title: "[Swipe] ",
    labels: ["swipe"],
    fields: [
      { type: "input", id: "merk", label: "Merk", placeholder: "bijv. AG1", required: true },
      { type: "dropdown", id: "project", label: "Project", description: "Voor welk eigen project is dit inspiratie?", options: [NO_PROJECT, ...projects], default: 0 },
      { type: "input", id: "link", label: "Link", description: "Ad Library-URL of andere link naar de ad.", placeholder: "https://www.facebook.com/ads/library/?id=..." },
      { type: "textarea", id: "screenshot", label: "Screenshot", description: "Sleep een afbeelding hierheen of plak hem (Ctrl+V). Op je telefoon tik je hier en kies je een foto." },
      { type: "dropdown", id: "format", label: "Format", options: ["Video", "Image", "Carousel", "Anders"], required: true },
      { type: "dropdown", id: "hook_type", label: "Hook-type", options: hookTypes },
      { type: "textarea", id: "hook", label: "Hook-tekst", description: "De eerste zin of wat er in de eerste 3 seconden gebeurt.", required: true },
      { type: "dropdown", id: "angle", label: "Angle", options: angles },
      { type: "input", id: "niche", label: "Niche", placeholder: "bijv. supplements" },
      { type: "textarea", id: "notities", label: "Notities", description: "Waarom valt deze ad op? Wat wil je ervan lenen?" },
    ],
  },
  {
    file: ".github/ISSUE_TEMPLATE/test.yml",
    name: "Nieuwe creative-test",
    description: "Leg een test-idee vast. Bijwerken (status, resultaat, les) doe je later met een reactie op het issue.",
    title: "[Test] ",
    labels: ["test"],
    fields: [
      { type: "input", id: "titel", label: "Titel", description: "Korte naam voor de test.", placeholder: "bijv. POV-hook vs. vraag-hook in UGC", required: true },
      { type: "dropdown", id: "project", label: "Project", options: ["algemeen", ...projects] },
      { type: "dropdown", id: "hook_type", label: "Hook-type", options: hookTypes },
      { type: "textarea", id: "hook", label: "Hook-tekst", description: "De openingszin of wat er in de eerste 3 seconden gebeurt." },
      { type: "dropdown", id: "angle", label: "Angle", options: angles },
      { type: "dropdown", id: "format", label: "Format", options: ["Video", "Image", "Carousel", "UGC"] },
      { type: "textarea", id: "hypothese", label: "Hypothese", description: "Wat verwacht je, en waarom?", placeholder: "Een POV-opening voelt herkenbaarder en verlaagt de CPA." },
      { type: "input", id: "bron", label: "Bron", description: "Waar komt het idee vandaan?", placeholder: "briefing 2026-12-10 · swipe issue-1 · eigen idee" },
      { type: "dropdown", id: "status", label: "Status", options: ["idee", "gemaakt", "live"], default: 0 },
    ],
  },
];

/** YAML-string: dubbele aanhalingstekens zijn geldig YAML en ontsnappen alles netjes. */
const q = (s: string) => JSON.stringify(s);

export function renderForm(f: Form): string {
  const out: string[] = [
    "# GEGENEREERD door scripts/sync-forms.ts uit config/tags.json en config/watchlist.json.",
    "# Niet met de hand aanpassen: draai `npm run sync-forms` (of laat GitHub het doen).",
    `name: ${q(f.name)}`,
    `description: ${q(f.description)}`,
    `title: ${q(f.title)}`,
    `labels: [${f.labels.map(q).join(", ")}]`,
    "body:",
  ];
  for (const fld of f.fields) {
    const opts = fld.type === "dropdown" ? [...new Set(fld.options.filter(Boolean))] : [];
    out.push(`  - type: ${fld.type}`, `    id: ${fld.id}`, "    attributes:", `      label: ${q(fld.label)}`);
    if (fld.description) out.push(`      description: ${q(fld.description)}`);
    if (fld.type !== "dropdown" && fld.placeholder) out.push(`      placeholder: ${q(fld.placeholder)}`);
    if (fld.type === "dropdown") {
      out.push("      options:", ...opts.map((o) => `        - ${q(o)}`));
      if (fld.default !== undefined) out.push(`      default: ${fld.default}`);
    }
    if (fld.required) out.push("    validations:", "      required: true");
  }
  return out.join("\n") + "\n";
}

const check = process.argv.includes("--check");
const stale: string[] = [];
for (const form of FORMS) {
  const want = renderForm(form);
  let have = "";
  try {
    have = readFileSync(path(form.file), "utf8").replace(/\r\n/g, "\n");
  } catch {
    /* bestaat nog niet */
  }
  if (have === want) continue;
  stale.push(form.file);
  if (!check) writeText(form.file, want);
}

if (check) {
  if (stale.length) {
    console.log(`Formulier(en) verouderd: ${stale.join(", ")}. Draai: npm run sync-forms`);
    process.exit(1);
  }
  console.log("Formulieren kloppen met tags.json en watchlist.json.");
} else {
  console.log(stale.length ? `Bijgewerkt: ${stale.join(", ")}` : "Formulieren waren al up-to-date.");
}
