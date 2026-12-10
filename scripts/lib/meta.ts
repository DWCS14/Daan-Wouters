// Houdt per bron bij of de laatste run gelukt is (data/meta.json → pagina Bronnen).
import type { MetaFile, SourceStatus } from "../../src/lib/types.ts";
import { dateNL, readJson, writeJson } from "./io.ts";

const EMPTY: MetaFile = {
  lastRun: new Date().toISOString(),
  sources: {},
  trendtrack: { mode: "mock", date: dateNL(), requests: 0, adsFetched: 0, creditsUsed: 0, creditsRemaining: null, dailyMaxAds: 200 },
};

export function readMeta(): MetaFile {
  return readJson<MetaFile>("data/meta.json", EMPTY);
}

export function setSourceStatus(source: string, status: SourceStatus, message?: string): void {
  const meta = readMeta();
  const now = new Date().toISOString();
  const prev = meta.sources[source];
  meta.sources[source] = {
    status,
    lastSuccess: status === "ok" || status === "mock" ? now : prev?.lastSuccess ?? null,
    ...(message ? { message } : {}),
  };
  meta.lastRun = now;
  writeJson("data/meta.json", meta);
}
