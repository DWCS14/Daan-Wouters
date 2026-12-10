import { useState } from "react";
import { mentionsOf, sources, youtube } from "../lib/data";
import { fmtDate, relative } from "../lib/format";
import type { YoutubeVideo } from "../lib/types";
import Thumb from "../components/Thumb";
import { Card, Empty, ExtLink, PageHeader, Section, Segmented } from "../components/ui";

type Tab = "youtube" | "x" | "linkedin";

function VideoGrid({ videos }: { videos: YoutubeVideo[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {videos.map((v) => (
        <a key={v.id} href={v.url} target="_blank" rel="noopener noreferrer" className="group overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
          <Thumb src={v.thumbnailUrl} label={v.channelName} kind="video" className="aspect-video w-full" />
          <div className="p-3">
            <div className="line-clamp-2 text-sm font-medium group-hover:underline">{v.title}</div>
            <div className="mt-1 text-xs text-[var(--ink-2)]">{v.favorite ? "★ " : ""}{v.channelName} · {relative(v.publishedAt)}</div>
          </div>
        </a>
      ))}
    </div>
  );
}

function Mentions({ needle }: { needle: string }) {
  const [open, setOpen] = useState(false);
  const m = mentionsOf(needle);
  if (!m.length) return <span className="text-xs text-[var(--ink-2)]">–</span>;
  return (
    <div>
      <button onClick={() => setOpen((o) => !o)} className="text-xs text-[var(--accent)] hover:underline">
        {m.length} vermelding{m.length === 1 ? "" : "en"} {open ? "▴" : "▾"}
      </button>
      {open && (
        <ul className="mt-2 space-y-1.5">
          {m.map((x, i) => (
            <li key={i} className="text-xs leading-relaxed">
              <span className="text-[var(--ink-2)]">{fmtDate(x.date, { day: "numeric", month: "short" })}:</span> {x.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Experts() {
  const [tab, setTab] = useState<Tab>("youtube");
  const enabled = new Set(sources.youtube.filter((c) => c.enabled).map((c) => c.name));
  const vids = youtube.videos.filter((v) => enabled.has(v.channelName) || !sources.youtube.length);
  const fav = vids.filter((v) => v.favorite);
  const rest = vids.filter((v) => !v.favorite);

  const xByCat = sources.x.reduce<Record<string, typeof sources.x>>((acc, a) => {
    (acc[a.category] ??= []).push(a);
    return acc;
  }, {});

  return (
    <>
      <PageHeader title="Experts" sub="YouTube wordt dagelijks opgehaald. X en LinkedIn worden alleen gelezen door de dagelijkse Claude-briefing.">
        <Segmented value={tab} onChange={setTab} options={[{ value: "youtube", label: "YouTube" }, { value: "x", label: `X (${sources.x.length})` }, { value: "linkedin", label: `LinkedIn (${sources.linkedin.length})` }]} />
      </PageHeader>

      {tab === "youtube" && (
        <>
          <Section title="★ Favorieten" className="mt-0">
            {fav.length ? <VideoGrid videos={fav} /> : <Empty>Nog geen video's.</Empty>}
          </Section>
          <Section title="Overige kanalen">
            {rest.length ? <VideoGrid videos={rest} /> : <Empty>Nog geen video's.</Empty>}
          </Section>
        </>
      )}

      {tab === "x" &&
        Object.entries(xByCat).map(([cat, list], i) => (
          <Section key={cat} title={`${cat} (${list.length})`} className={i === 0 ? "mt-0" : ""}>
            <Card className="divide-y divide-[var(--line)]">
              {list.map((a) => (
                <div key={a.handle} className={`grid grid-cols-[1fr_auto] items-start gap-3 px-4 py-2.5 sm:grid-cols-[14rem_1fr_auto] ${a.enabled ? "" : "opacity-50"}`}>
                  <ExtLink href={`https://x.com/${a.handle}`} className="text-sm">@{a.handle}</ExtLink>
                  <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto"><Mentions needle={`@${a.handle}`} /></div>
                  <span className="text-xs text-[var(--ink-2)]">{a.note ?? (a.enabled ? "" : "uit")}</span>
                </div>
              ))}
            </Card>
          </Section>
        ))}

      {tab === "linkedin" && (
        <Card className="divide-y divide-[var(--line)]">
          {sources.linkedin.map((p) => (
            <div key={p.name} className={`grid grid-cols-[1fr_auto] items-start gap-3 px-4 py-3 sm:grid-cols-[14rem_1fr_auto] ${p.enabled ? "" : "opacity-50"}`}>
              <div>
                {p.profileUrl ? <ExtLink href={p.profileUrl} className="text-sm">{p.name}</ExtLink> : <span className="text-sm">{p.name}</span>}
                <div className="text-xs text-[var(--ink-2)]">{p.category}</div>
              </div>
              <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto"><Mentions needle={p.name} /></div>
              <span className="text-xs text-amber-700 dark:text-amber-400">{!p.profileUrl ? "profiel-URL nog invullen" : ""}{p.note ? ` · ${p.note}` : ""}</span>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
