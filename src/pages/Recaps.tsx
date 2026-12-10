import { useState } from "react";
import { recaps } from "../lib/data";
import { fmtDate } from "../lib/format";
import Markdown from "../components/Markdown";
import { Card, Empty, MockTag, PageHeader } from "../components/ui";

const MAX = 1300;

function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fout">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("ok");
    } catch {
      // oudere browsers: via een tijdelijk tekstvak
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      setState(ok ? "ok" : "fout");
    }
    setTimeout(() => setState("idle"), 2000);
  }
  return (
    <button onClick={copy} className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90" aria-live="polite">
      {state === "ok" ? "Gekopieerd ✓" : state === "fout" ? "Kopiëren lukte niet" : "Kopieer tekst"}
    </button>
  );
}

function weekLabel(week: string): string {
  const n = week.match(/W(\d+)/)?.[1];
  return n ? `Week ${Number(n)}` : week;
}

export default function Recaps() {
  const [idx, setIdx] = useState(0);
  const r = recaps[idx];

  return (
    <>
      <PageHeader title="Weekrecaps" sub="Elke vrijdag: de 3 lessen van de week en een LinkedIn-concept.">
        {recaps.length > 1 && (
          <select
            value={idx}
            onChange={(e) => setIdx(Number(e.target.value))}
            className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 text-sm"
            aria-label="Kies een week"
          >
            {recaps.map((x, i) => (
              <option key={x.week} value={i}>{weekLabel(x.week)}{x.van ? ` · ${fmtDate(x.van, { day: "numeric", month: "short" })}` : ""}</option>
            ))}
          </select>
        )}
      </PageHeader>

      {!r ? (
        <Empty>Nog geen weekrecap. Die schrijft de geplande Claude-taak elke vrijdag in <code>data/recaps/</code>.</Empty>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] xl:items-start">
          <Card className="p-5 sm:p-7">
            <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-[var(--ink-2)]">
              {weekLabel(r.week)}
              {r.van && r.tot && <> · {fmtDate(r.van, { day: "numeric", month: "short" })} – {fmtDate(r.tot, { day: "numeric", month: "short" })}</>}
              {r.voorbeeld && <MockTag />}
            </div>
            <Markdown source={r.body} />
          </Card>

          <Card className="p-5 xl:sticky xl:top-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">LinkedIn-concept</h2>
              <span className={`text-xs tabular-nums ${r.linkedin.length > MAX ? "font-medium text-red-600 dark:text-red-400" : "text-[var(--ink-2)]"}`}>
                {r.linkedin.length} / {MAX} tekens
              </span>
            </div>
            {r.linkedin ? (
              <>
                <div className="max-h-[32rem] overflow-y-auto whitespace-pre-wrap rounded-xl bg-[var(--surface-2)] p-4 text-sm leading-relaxed">{r.linkedin}</div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <CopyButton text={r.linkedin} />
                  <a href="https://www.linkedin.com/feed/" target="_blank" rel="noopener noreferrer" className="text-sm text-[var(--accent)] hover:underline">
                    Open LinkedIn →
                  </a>
                </div>
                <p className="mt-3 text-xs text-[var(--ink-2)]">Een concept: lees het na en maak het je eigen voordat je post.</p>
              </>
            ) : (
              <p className="text-sm text-[var(--ink-2)]">Deze recap heeft geen LinkedIn-concept.</p>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
