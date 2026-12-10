import { useMemo, useState } from "react";
import { githubUrl, newTestUrl, projectNames, tags, tests } from "../lib/data";
import { tagText } from "../lib/tagging";
import { fmtDate, fmtNumber } from "../lib/format";
import { TEST_STATUSES, type TestItem, type TestStatus } from "../lib/types";
import { Empty, ExtLink, FormatBadge, MockTag, PageHeader, Select, TagChip } from "../components/ui";

const STATUS_LABEL: Record<TestStatus, string> = {
  idee: "Idee",
  gemaakt: "Gemaakt",
  live: "Live",
  afgerond: "Afgerond",
  geschrapt: "Geschrapt",
};
const STATUS_DOT: Record<TestStatus, string> = {
  idee: "#9c9c9c",
  gemaakt: "#f47230",
  live: "#257de0",
  afgerond: "#00b894",
  geschrapt: "#c4c4c4",
};

// angle in een test is een naam (bijv. "Pijnpunt"); koppel aan de tag-id
const angleIdByName = new Map(tags.angles.map((t) => [t.name.toLowerCase(), t.id]));

type Row = TestItem & { hookTags: string[]; angleId: string };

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

function TestCard({ t }: { t: Row }) {
  const issue = t.issueNumber ? githubUrl(`issues/${t.issueNumber}`) : null;
  return (
    <article className={`flex flex-col gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 ${t.status === "geschrapt" ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold leading-snug">{t.titel}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--ink-2)]">
            {t.project} · {fmtDate(t.updatedAt)} {t.mock && <MockTag />}
          </div>
        </div>
        {t.format && <FormatBadge type={t.format} />}
      </div>
      {t.hook && <p className="text-[13px] leading-snug">“{t.hook}”</p>}
      {(t.hookTags.length > 0 || t.angle) && (
        <div className="flex flex-wrap gap-1">
          {t.hookTags.map((h) => <TagChip key={h} id={h} kind="hook" />)}
          {t.angleId ? <TagChip id={t.angleId} kind="angle" /> : t.angle && <span className="text-[11px] text-[var(--ink-2)]">{t.angle}</span>}
        </div>
      )}
      {t.hypothese && <p className="line-clamp-3 text-xs leading-relaxed text-[var(--ink-2)]" title={t.hypothese}>{t.hypothese}</p>}
      {t.resultaat.tekst && <p className="text-xs leading-relaxed"><span className="font-medium">Resultaat:</span> {t.resultaat.tekst}</p>}
      <Metrics t={t} />
      <div className="mt-auto flex flex-wrap justify-between gap-x-3 gap-y-1 pt-1 text-xs text-[var(--ink-2)]">
        <span className="truncate" title={t.bron}>Bron: {t.bron || "–"}</span>
        {issue && <ExtLink href={issue}>Bijwerken</ExtLink>}
      </div>
    </article>
  );
}

export default function Tests() {
  const rows: Row[] = useMemo(
    () =>
      tests.items
        .map((t) => ({ ...t, hookTags: tagText(t.hook, tags.hooks), angleId: angleIdByName.get(t.angle.toLowerCase()) ?? "" }))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [],
  );
  const [project, setProject] = useState("");
  const [hook, setHook] = useState("");
  const [angle, setAngle] = useState("");
  const [showGeschrapt, setShowGeschrapt] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const list = rows.filter((t) => (!project || t.project === project) && (!hook || t.hookTags.includes(hook)) && (!angle || t.angleId === angle));
  const lessen = list.filter((t) => t.status === "afgerond" && t.les.trim());
  const columns = TEST_STATUSES.filter((s) => s !== "geschrapt" || showGeschrapt);
  const nGeschrapt = list.filter((t) => t.status === "geschrapt").length;
  const formUrl = newTestUrl({ project: project || undefined });

  return (
    <>
      <PageHeader title="Tests" sub="Van inzicht naar test naar resultaat naar les.">
        <div className="flex items-center gap-2">
          <button onClick={() => setShowHelp((v) => !v)} className="rounded-lg border border-[var(--line)] px-3 py-2 text-sm text-[var(--ink-2)] hover:text-[var(--ink)]">
            Hoe werkt het?
          </button>
          {formUrl && (
            <a href={formUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90">
              + Test toevoegen
            </a>
          )}
        </div>
      </PageHeader>

      {showHelp && (
        <div className="mb-6 space-y-2 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-4 text-sm leading-relaxed">
          <p><strong>Toevoegen:</strong> klik op <em>+ Test toevoegen</em> of op <em>→ Maak test</em> bij een punt in de briefing. Je komt op een GitHub-formulier; klik daar op <em>Create</em>.</p>
          <p><strong>Bijwerken:</strong> klik op <em>Bijwerken</em> bij een test en plaats een reactie op het issue. Alleen een status is genoeg, bijv. <code>live</code>. Of meerdere regels:</p>
          <pre className="overflow-x-auto rounded-lg bg-[var(--surface)] p-3 text-xs">{`status: afgerond\nresultaat: POV won op hookrate\nspend: 450\nctr: 1,9\ncpa: 11,20\nroas: 2,4\nles: herkenbare situatie werkt beter dan een vraag`}</pre>
          <p>Binnen ±1 minuut verwerkt GitHub je reactie en reageert met ✅. Na een paar minuten staat het hier. Bij <em>afgerond</em> of <em>geschrapt</em> sluit het issue vanzelf.</p>
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:grid-cols-3">
        <div className="col-span-2 sm:col-span-1">
          <Select label="Project" value={project} onChange={setProject} options={[...projectNames, "algemeen"].map((p) => ({ value: p, label: p }))} />
        </div>
        <Select label="Hook" value={hook} onChange={setHook} options={tags.hooks.map((t) => ({ value: t.id, label: t.name }))} />
        <Select label="Angle" value={angle} onChange={setAngle} options={tags.angles.map((t) => ({ value: t.id, label: t.name }))} />
      </div>

      <section className="mb-8">
        <h2 className="mb-3 text-base font-semibold">Lessen</h2>
        {lessen.length ? (
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            {lessen.map((t) => (
              <article key={t.id} className="w-72 shrink-0 snap-start rounded-xl border border-[var(--line)] border-l-4 bg-[var(--surface)] p-3.5" style={{ borderLeftColor: STATUS_DOT.afgerond }}>
                <p className="text-sm font-medium leading-snug">{t.les}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--ink-2)]">
                  {t.project} · {t.titel} · {fmtDate(t.updatedAt)} {t.mock && <MockTag />}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty>Nog geen lessen. Zet een test op <code>afgerond</code> en schrijf er een <code>les:</code> bij.</Empty>
        )}
      </section>

      {rows.length === 0 ? (
        <Empty>Nog geen tests. Klik op '+ Test toevoegen'.</Empty>
      ) : (
        <>
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0 xl:grid xl:overflow-visible" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
            {columns.map((s) => {
              const col = list.filter((t) => t.status === s);
              return (
                <div key={s} className="flex w-72 shrink-0 flex-col rounded-2xl bg-[var(--surface-2)] p-2.5 xl:w-auto">
                  <div className="mb-2.5 flex items-center gap-2 px-1 text-sm font-medium">
                    <span className="size-2 rounded-full" style={{ background: STATUS_DOT[s] }} />
                    {STATUS_LABEL[s]}
                    <span className="ml-auto text-xs font-normal tabular-nums text-[var(--ink-2)]">{col.length}</span>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {col.length ? col.map((t) => <TestCard key={t.id} t={t} />) : <p className="px-1 py-4 text-center text-xs text-[var(--ink-2)]">Leeg</p>}
                  </div>
                </div>
              );
            })}
          </div>
          {nGeschrapt > 0 && (
            <button onClick={() => setShowGeschrapt((v) => !v)} className="text-sm text-[var(--accent)] hover:underline">
              {showGeschrapt ? "Verberg geschrapte tests" : `Toon geschrapte tests (${nGeschrapt})`}
            </button>
          )}
        </>
      )}
    </>
  );
}
