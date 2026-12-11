// "Long-runner race": top 10 actieve ads op aantal dagen actief, als horizontale balken.
// Bij een ander filter schuiven de rijen naar hun nieuwe plek en groeien/krimpen de balken
// (alleen als de gebruiker geen "minder beweging" heeft ingesteld).
import { useEffect, useState } from "react";
import type { EnrichedAd } from "../lib/data";
import { MEDIA_LABEL } from "../lib/format";
import { SERIES, useIsDark } from "../lib/theme";

const ROW = 34;

export default function LongRunnerRace({ list, threshold }: { list: EnrichedAd[]; threshold: number }) {
  const dark = useIsDark();
  const c = dark ? SERIES.dark : SERIES.light;
  const max = Math.max(threshold, ...list.map((a) => a.daysRunning), 1);
  // eerst op 0 tekenen en dan naar de echte breedte, zodat de balken bij het laden ook "racen"
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const pct = (d: number) => (grown ? (d / max) * 100 : 0);

  return (
    <div className="relative" style={{ height: list.length * ROW }} role="list" aria-label="Langst actieve ads">
      {list.map((a, i) => (
        <a
          key={a.id}
          role="listitem"
          href={a.adLibraryUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`${a.brand} · ${MEDIA_LABEL[a.mediaType] ?? a.mediaType} · ${a.daysRunning} dagen actief\n${a.body}`}
          className="group absolute inset-x-0 flex h-[30px] items-center gap-2 rounded-md motion-safe:transition-transform motion-safe:duration-500 hover:bg-[var(--surface-2)]"
          style={{ transform: `translateY(${i * ROW}px)` }}
        >
          <span className="w-5 shrink-0 text-right text-xs tabular-nums text-[var(--ink-2)]">{i + 1}</span>
          <span className="w-[8rem] shrink-0 truncate text-sm sm:w-[9.5rem]">
            {a.brand}
            <span className="ml-1 text-xs text-[var(--ink-2)]">· {MEDIA_LABEL[a.mediaType] ?? a.mediaType}</span>
          </span>
          <span className="relative h-3.5 min-w-0 flex-1">
            {/* grens voor long-runner: per rij een stukje stippellijn, samen één verticale lijn */}
            <span
              className="pointer-events-none absolute -inset-y-2.5 border-l border-dashed border-[var(--ink-2)] opacity-50"
              style={{ left: `${(threshold / max) * 100}%` }}
            />
            <span
              className="absolute inset-y-0 left-0 rounded-r-[4px] motion-safe:transition-[width] motion-safe:duration-700 motion-safe:ease-out"
              style={{ width: `${pct(a.daysRunning)}%`, background: c.bar }}
            />
          </span>
          <span className="w-[3rem] shrink-0 text-right text-sm font-medium tabular-nums">{a.daysRunning} d</span>
        </a>
      ))}
    </div>
  );
}
