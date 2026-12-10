import { Link } from "react-router-dom";
import { angleIdFor, githubUrl, hookIdsFor, newTestUrl, projectPath } from "../lib/data";
import { fmtDate, fmtNumber } from "../lib/format";
import type { TestItem, TestStatus } from "../lib/types";
import { ExtLink, FormatBadge, MockTag, TagChip } from "./ui";

export const STATUS_LABEL: Record<TestStatus, string> = {
  idee: "Idee",
  gemaakt: "Gemaakt",
  live: "Live",
  afgerond: "Afgerond",
  geschrapt: "Geschrapt",
};
export const STATUS_DOT: Record<TestStatus, string> = {
  idee: "#9c9c9c",
  gemaakt: "#f47230",
  live: "#257de0",
  afgerond: "#00b894",
  geschrapt: "#c4c4c4",
};

export type Row = TestItem & { hookTags: string[]; angleId: string };
export const toRow = (t: TestItem): Row => ({ ...t, hookTags: hookIdsFor(t.hook, t.hookType), angleId: angleIdFor(t.angle) });

function Metrics({ t }: { t: TestItem }) {
  const r = t.resultaat;
  const parts = [
    r.spend != null && `€${fmtNumber(r.spend)} spend`,
    r.ctr != null && `CTR ${String(r.ctr).replace(".", ",")}%`,
    r.cpa != null && `CPA €${r.cpa.toFixed(2).replace(".", ",")}`,
    r.roas != null && `ROAS ${String(r.roas).replace(".", ",")}`,
  ].filter(Boolean) as string[];
  if (!parts.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {parts.map((p) => (
        <span key={p} className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 text-[11px] tabular-nums">{p}</span>
      ))}
    </div>
  );
}

export default function TestCard({ t }: { t: Row }) {
  const issue = t.issueNumber ? githubUrl(`issues/${t.issueNumber}`) : null;
  return (
    <article className={`flex flex-col gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 ${t.status === "geschrapt" ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold leading-snug">{t.titel}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--ink-2)]">
            {projectPath(t.project) ? <Link to={projectPath(t.project)!} className="hover:text-[var(--accent)] hover:underline">{t.project}</Link> : t.project} · {fmtDate(t.updatedAt)} {t.mock && <MockTag />}
          </div>
        </div>
        {t.format && <FormatBadge type={t.format} />}
      </div>
      {t.hook && <p className="text-[13px] leading-snug">“{t.hook}”</p>}
      {(t.hookTags.length > 0 || t.angle || t.hookType) && (
        <div className="flex flex-wrap gap-1">
          {t.hookTags.map((h) => <TagChip key={h} id={h} kind="hook" />)}
          {t.angleId ? <TagChip id={t.angleId} kind="angle" /> : t.angle && <span className="text-[11px] text-[var(--ink-2)]">{t.angle}</span>}
          {!t.hookTags.length && t.hookType && <span className="text-[11px] text-[var(--ink-2)]">{t.hookType}</span>}
        </div>
      )}
      {t.hypothese && <p className="line-clamp-3 text-xs leading-relaxed text-[var(--ink-2)]" title={t.hypothese}>{t.hypothese}</p>}
      {t.resultaat.tekst && <p className="text-xs leading-relaxed"><span className="font-medium">Resultaat:</span> {t.resultaat.tekst}</p>}
      <Metrics t={t} />
      <div className="mt-auto flex flex-wrap justify-between gap-x-3 gap-y-1 pt-1 text-xs text-[var(--ink-2)]">
        <span className="truncate" title={t.bron}>Bron: {t.bron || "–"}</span>
        {issue ? (
          <ExtLink href={issue}>Bijwerken</ExtLink>
        ) : (
          !t.mock && (
            <span title="Dit idee komt uit de briefing en heeft nog geen issue. Maak er een aan om het bij te werken.">
              <ExtLink href={newTestUrl({ titel: t.titel, project: t.project, hook: t.hook, hook_type: t.hookType, angle: t.angle, format: t.format ? (t.format === "ugc" ? "UGC" : t.format[0]!.toUpperCase() + t.format.slice(1)) : "", hypothese: t.hypothese, bron: t.bron }) ?? "#"}>
                Oppakken →
              </ExtLink>
            </span>
          )
        )}
      </div>
    </article>
  );
}

