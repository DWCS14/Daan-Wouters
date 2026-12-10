// GitHub rekent in UTC, Nederland wisselt tussen winter- en zomertijd.
// De workflow start daarom om 04:00 én 05:00 UTC; dit script laat alleen de run
// door die om (of na) 06:00 Nederlandse tijd valt en vandaag nog niet gedraaid heeft.
import { appendFileSync } from "node:fs";
import { dateNL } from "./lib/io.ts";
import { readMeta } from "./lib/meta.ts";

const event = process.env.GITHUB_EVENT_NAME ?? "manual";
const hourNL = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", hour: "2-digit", hour12: false }).format(new Date()));
const today = dateNL();
const already = readMeta().lastScheduledDate === today;

const run = event !== "schedule" || (hourNL >= 6 && !already);
console.log(`event=${event} uur(NL)=${hourNL} vandaag al gedraaid=${already} → run=${run}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `run=${run}\n`);
