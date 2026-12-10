import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ads, briefings, githubUrl, lastUpdated, news, tests, youtube } from "../lib/data";
import { sameTitle } from "../lib/match";
import { daysSince, fmtDate, fmtDateTime, relative } from "../lib/format";
import AdCard from "../components/AdCard";
import Markdown, { renderInline } from "../components/Markdown";
import { splitTestSection } from "../lib/briefingTests";
import Thumb from "../components/Thumb";
import { Card, Empty, ExtLink, MockTag, PageHeader, Section } from "../components/ui";

export default function Today() {
  const [idx, setIdx] = useState(0);
  const brief = briefings[idx];
  const split = useMemo(() => (brief ? splitTestSection(brief.body, brief.date) : null), [brief]);

  // Nieuwe ads bij watchlist-merken: laatste 2 dagen; als dat leeg is, laatste 7 dagen.
  const watchAds = ads.filter((a) => a.watch).sort((a, b) => b.firstSeenAt.localeCompare(a.firstSeenAt));
  let win = 2;
  let newWatch = watchAds.filter((a) => daysSince(a.firstSeenAt) <= win);
  if (newWatch.length === 0) {
    win = 7;
    newWatch = watchAds.filter((a) => daysSince(a.firstSeenAt) <= win);
  }

  const favVideos = youtube.videos.filter((v) => v.favorite).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 6);
  const topNews = [...news.items].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 5);

  const today = new Date().toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" });

  return (
    <>
      <PageHeader title="Vandaag" sub={<>{today.charAt(0).toUpperCase() + today.slice(1)} · laatst bijgewerkt {fmtDateTime(lastUpdated)}</>} />

      <Card className="p-5 sm:p-7">
        {brief ? (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-2)]">
              <span className="flex items-center gap-2">
                Dagelijkse briefing · {fmtDate(brief.date, { weekday: "short", day: "numeric", month: "long" })}
                {brief.data.voorbeeld === true && <MockTag />}
              </span>
              {briefings.length > 1 && (
                <select
                  value={idx}
                  onChange={(e) => setIdx(Number(e.target.value))}
                  className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-xs"
                  aria-label="Kies een eerdere briefing"
                >
                  {briefings.map((b, i) => (
                    <option key={b.date} value={i}>{fmtDate(b.date)}</option>
                  ))}
                </select>
              )}
            </div>
            {split ? (
              <>
                <Markdown source={split.before} />
                <div className="prose-brief">
                  <h2>{split.heading}</h2>
                  <ul>
                    {split.ideas.map((it, i) => (
                      <li key={i}>
                        <input type="checkbox" disabled />
                        <span dangerouslySetInnerHTML={{ __html: renderInline(it.raw) }} />{" "}
                        {(() => {
                          const t = tests.items.find((x) => !x.mock && x.issueNumber != null && x.project === it.project && sameTitle(x.titel, it.titel));
                          return t ? (
                            <a
                              href={githubUrl(`issues/${t.issueNumber}`) ?? "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ml-1 inline-block whitespace-nowrap rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-xs font-medium !no-underline"
                              title="Van dit idee is al een test gemaakt"
                            >
                              ✓ Test #{t.issueNumber} · {t.status}
                            </a>
                          ) : null;
                        })() ?? (it.url && (
                          <a
                            href={it.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-1 inline-block whitespace-nowrap rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 py-0.5 text-xs font-medium !no-underline hover:border-[var(--accent)]"
                            title="Opent het testformulier op GitHub, al ingevuld"
                          >
                            → Maak test
                          </a>
                        ))}
                      </li>
                    ))}
                  </ul>
                </div>
                {split.after.trim() && <Markdown source={split.after} />}
              </>
            ) : (
              <Markdown source={brief.body} />
            )}
          </>
        ) : (
          <Empty>Nog geen briefing. Die verschijnt hier zodra de geplande Claude-taak er een in <code>data/briefings/</code> zet.</Empty>
        )}
      </Card>

      <Section
        title={`Nieuwe ads bij watchlist-merken${win === 7 ? " (laatste 7 dagen)" : ""}`}
        action={<Link to="/watchlist" className="text-sm text-[var(--accent)] hover:underline">Watchlist →</Link>}
      >
        {newWatch.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {newWatch.slice(0, 6).map((a) => <AdCard key={a.id} ad={a} compact />)}
          </div>
        ) : (
          <Empty>Geen nieuwe ads bij je watchlist-merken deze week.</Empty>
        )}
        {newWatch.length > 6 && (
          <p className="mt-3 text-sm text-[var(--ink-2)]">
            + {newWatch.length - 6} meer in de <Link to="/ads" className="text-[var(--accent)] hover:underline">Ads-explorer</Link>
          </p>
        )}
      </Section>

      <div className="grid gap-x-8 lg:grid-cols-2">
        <Section title="Nieuw van ★ kanalen" action={<Link to="/experts" className="text-sm text-[var(--accent)] hover:underline">Experts →</Link>}>
          {favVideos.length ? (
            <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
              {favVideos.map((v) => (
                <li key={v.id}>
                  <a href={v.url} target="_blank" rel="noopener noreferrer" className="flex gap-3 p-3 hover:bg-[var(--surface-2)]">
                    <Thumb src={v.thumbnailUrl} label="▶" className="aspect-video w-28 shrink-0 rounded-lg" />
                    <div className="min-w-0">
                      <div className="line-clamp-2 text-sm font-medium">{v.title}</div>
                      <div className="mt-1 text-xs text-[var(--ink-2)]">★ {v.channelName} · {relative(v.publishedAt)}</div>
                    </div>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nog geen video's van je favoriete kanalen.</Empty>
          )}
        </Section>

        <Section title="Top-nieuws" action={<Link to="/nieuws" className="text-sm text-[var(--accent)] hover:underline">Alle nieuws →</Link>}>
          {topNews.length ? (
            <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
              {topNews.map((n) => (
                <li key={n.id} className="p-3.5">
                  <ExtLink href={n.url} className="!text-[var(--ink)] text-sm font-medium">{n.title}</ExtLink>
                  <div className="mt-1 text-xs text-[var(--ink-2)]">{n.source} · {relative(n.publishedAt)}</div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nog geen nieuws.</Empty>
          )}
        </Section>
      </div>
    </>
  );
}
