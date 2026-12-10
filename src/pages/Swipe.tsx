import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { angleIdFor, githubUrl, hookIdsFor, projectNames, projectPath, swipe, tags } from "../lib/data";
import { fmtDate, MEDIA_LABEL } from "../lib/format";
import Thumb from "../components/Thumb";
import { Empty, ExtLink, FormatBadge, MockTag, PageHeader, Select, TagChip } from "../components/ui";

const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b));

export default function Swipe() {
  const items = useMemo(
    () =>
      swipe.items
        .map((s) => ({
          ...s,
          hookTags: hookIdsFor(s.hook, s.hookType),
          angleId: angleIdFor(s.angle),
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [],
  );
  const [q, setQ] = useState("");
  const [format, setFormat] = useState("");
  const [hook, setHook] = useState("");
  const [angle, setAngle] = useState("");
  const [niche, setNiche] = useState("");
  const [project, setProject] = useState("");
  const [showHelp, setShowHelp] = useState(false);

  const formUrl = githubUrl("issues/new?template=swipe.yml");

  const list = items.filter(
    (s) =>
      (!q || `${s.brand} ${s.hook} ${s.notes}`.toLowerCase().includes(q.toLowerCase())) &&
      (!format || s.format === format) &&
      (!hook || s.hookTags.includes(hook)) &&
      (!angle || s.angleId === angle) &&
      (!niche || s.niche === niche) &&
      (!project || s.project === project),
  );

  return (
    <>
      <PageHeader title="Swipe file" sub="Ads die je zelf hebt gespot en opgeslagen.">
        {formUrl ? (
          <a href={formUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90">
            + Ad toevoegen
          </a>
        ) : (
          <button onClick={() => setShowHelp((v) => !v)} className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90">
            + Ad toevoegen
          </button>
        )}
      </PageHeader>

      {showHelp && (
        <div className="mb-6 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-4 text-sm">
          Deze knop opent straks een formulier op GitHub (werkt ook op je telefoon). Dat wordt aangezet in fase 3 en 5: vul dan in{" "}
          <code>config/settings.json</code> bij <code>github</code> je gebruikersnaam en repo-naam in.
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:grid-cols-3 lg:grid-cols-6">
        <label className="col-span-2 flex flex-col gap-1 text-xs text-[var(--ink-2)] sm:col-span-3 lg:col-span-1">
          Zoeken
          <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Merk, hook, notitie…" className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]" />
        </label>
        <Select label="Format" value={format} onChange={setFormat} options={["video", "image", "carousel"].map((f) => ({ value: f, label: MEDIA_LABEL[f] }))} />
        <Select label="Hook" value={hook} onChange={setHook} options={tags.hooks.map((t) => ({ value: t.id, label: t.name }))} />
        <Select label="Angle" value={angle} onChange={setAngle} options={tags.angles.map((t) => ({ value: t.id, label: t.name }))} />
        <Select label="Project" value={project} onChange={setProject} options={projectNames.map((n) => ({ value: n, label: n }))} />
        <Select label="Niche" value={niche} onChange={setNiche} options={uniq(items.map((s) => s.niche)).map((n) => ({ value: n, label: n }))} />
      </div>

      {list.length === 0 ? (
        <Empty>{items.length ? "Niets gevonden met deze filters." : "Je swipe file is nog leeg. Klik op '+ Ad toevoegen'."}</Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s) => (
            <article key={s.id} className="flex flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
              <Thumb src={s.screenshotUrl} label={s.brand} kind={s.format} className="aspect-[4/3] w-full" />
              <div className="flex flex-1 flex-col gap-2 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">{s.brand} {s.mock && <MockTag />}</div>
                    <div className="text-xs text-[var(--ink-2)]">{s.project && projectPath(s.project) && <><Link to={projectPath(s.project)!} className="hover:text-[var(--accent)] hover:underline">voor {s.project}</Link> · </>}{[s.niche, `opgeslagen ${fmtDate(s.createdAt)}`].filter(Boolean).join(" · ")}</div>
                  </div>
                  <FormatBadge type={s.format} />
                </div>
                <p className="text-sm font-medium leading-snug">“{s.hook}”</p>
                <div className="flex flex-wrap gap-1">
                  {s.hookTags.map((h) => <TagChip key={h} id={h} kind="hook" />)}
                  {s.angleId ? <TagChip id={s.angleId} kind="angle" /> : s.angle && <span className="text-[11px] text-[var(--ink-2)]">{s.angle}</span>}
                  {!s.hookTags.length && s.hookType && <span className="text-[11px] text-[var(--ink-2)]">{s.hookType}</span>}
                </div>
                {s.notes && <p className="text-xs leading-relaxed text-[var(--ink-2)]">{s.notes}</p>}
                <div className="mt-auto flex gap-4 pt-1 text-xs">
                  {s.link && <ExtLink href={s.link}>Bekijk ad</ExtLink>}
                  {s.issueNumber && githubUrl(`issues/${s.issueNumber}`) && <ExtLink href={githubUrl(`issues/${s.issueNumber}`)!}>Issue #{s.issueNumber}</ExtLink>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
