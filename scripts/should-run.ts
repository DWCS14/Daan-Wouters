// GitHub rekent in UTC, Nederland wisselt tussen winter- en zomertijd.
// De workflow start daarom om 04:00 én 05:00 UTC; dit script laat alleen de run
// door die om (of na) 06:00 Nederlandse tijd valt en vandaag nog niet gedraaid heeft.
// Is de dagelijkse run al geweest maar misten er YouTube-kanalen, dan haalt een latere run
// alleen die kanalen op (youtube=true).
import { appendFileSync } from "node:fs";
import { dateNL } from "./lib/io.ts";
import { readMeta } from "./lib/meta.ts";

const event = process.env.GITHUB_EVENT_NAME ?? "manual";
const hourNL = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", hour: "2-digit", hour12: false }).format(new Date()));
const today = dateNL();
const meta = readMeta();
const already = meta.lastScheduledDate === today;

const run = event !== "schedule" || (hourNL >= 6 && !already);
const youtube = !run && already && meta.sources.youtube?.status === "error";
console.log(`event=${event} uur(NL)=${hourNL} vandaag al gedraaid=${already} → run=${run} youtube=${youtube}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `run=${run}\nyoutube=${youtube}\n`);
