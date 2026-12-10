import { Link, useParams } from "react-router-dom";
import { ads, mentionsOf, newTestUrl, settings, slugify, swipe, tests, watchlist, type EnrichedAd } from "../lib/data";
import { daysSince, fmtDate } from "../lib/format";
import type { WatchBrand } from "../lib/types";
import { adLibraryUrlForPage } from "../../scripts/lib/trendtrack";
import AdCard from "../components/AdCard";
import Thumb from "../components/Thumb";
import TestCard, { toRow } from "../components/TestCard";
import { renderInline } from "../components/Markdown";
import { Empty, ExtLink, FormatBadge, MockTag, PageHeader, Section } from "../components/ui";

const RECENT_DAYS = 14;
const OPEN = ["idee", "gemaakt", "live"];

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-[var(--line)] px-4 py-3 text-sm text-[var(--ink-2)]">{children}</p>;
}

const realNiche = (n?: string) => (n && n !== "TODO" ? n : "");
const adsOf = (name: string) => ads.filter((a) => a.watch?.brand === name);
const byNewest = (a: EnrichedAd, b: EnrichedAd) => b.firstSeenAt.localeCompare(a.firstSeenAt);
const isLongRunner = (a: EnrichedAd) => a.status === "active" && a.daysRunning >= settings.longRunnerMinDays;

function CompetitorBlock({ c }: { c: WatchBrand }) {
  const list = adsOf(c.name);
  const recent = list.filter((a) => daysSince(a.firstSeenAt) <= RECENT_DAYS).sort(byNewest);
  const runners = list.filter(isLongRunner).sort((a, b) => b.daysRunning - a.daysRunning);
  const linked = Boolean(c.facebookPageId || c.trendtrackBrandtrackerId);
  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{c.name}</h3>
        <div className="flex gap-3 text-xs">
          <ExtLink href={adLibraryUrlForPage(c.facebookPageId ?? "", c.name)}>Ad Library</ExtLink>
          {c.website && <ExtLink href={`https://${c.website.replace(/^https?:\/\//, "")}`}>Website</ExtLink>}
        </div>
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-[var(--ink-2)]">
          {linked
            ? "Nog geen ads opgehaald voor dit merk."
            : <>Nog geen ads: vul bij deze concurrent een <code>facebookPageId</code> of <code>trendtrackBrandtrackerId</code> in, in <code>config/watchlist.json</code>.</>}
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <h4 className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--ink-2)]">Nieuw (laatste {RECENT_DAYS} dagen)</h4>
            {recent.length ? (
              <ul className="space-y-2">
                {recent.slice(0, 4).map((a) => <AdRow key={a.id} a={a} sub={`gestart ${fmtDate(a.firstSeenAt)}`} />)}
              </ul>
            ) : <p className="text-xs text-[var(--ink-2)]">Geen nieuwe ads.</p>}
          </div>
          <div>
            <h4 className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--ink-2)]">Long-runners (≥ {settings.longRunnerMinDays} dagen)</h4>
            {runners.length ? (
              <ul className="space-y-2">
                {runners.slice(0, 4).map((a) => <AdRow key={a.id} a={a} sub={`${a.daysRunning} dagen actief`} />)}
              </ul>
            ) : <p className="text-xs text-[var(--ink-2)]">Geen long-runners.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function AdRow({ a, sub }: { a: EnrichedAd; sub: string }) {
  return (
    <li>
      <a href={a.adLibraryUrl} target="_blank" rel="noopener noreferrer" className="flex gap-3 rounded-lg border border-[var(--line)] p-2 hover:bg-[var(--surface-2)]">
        <Thumb src={a.thumbnailUrl} label="" kind={a.mediaType} className="size-12 shrink-0 rounded-md" />
        <div className="min-w-0 text-xs">
          <div className="line-clamp-2 text-[13px] leading-snug">{a.body || a.title}</div>
          <div className="mt-1 flex items-center gap-2 text-[var(--ink-2)]">
            <FormatBadge type={a.mediaType} /> {sub} {a.mock && <MockTag />}
          </div>
        </div>
      </a>
    </li>
  );
}

export default function Project() {
  const { id = "" } = useParams();
  const group = watchlist.groups.find((g) => g.name === "Eigen projecten");
  const p = group?.brands.find((b) => slugify(b.name) === id);

  if (!p) {
    return (
      <>
        <PageHeader title="Project niet gevonden" />
        <Empty>
          Dit project staat niet in de groep "Eigen projecten" in <code>config/watchlist.json</code>.{" "}
          <Link to="/watchlist" className="text-[var(--accent)] hover:underline">Naar de watchlist →</Link>
        </Empty>
      </>
    );
  }

  const niche = realNiche(p.niche);
  const competitors = p.concurrenten ?? [];
  const compNames = new Set(competitors.map((c) => c.name.toLowerCase()));
  const own = adsOf(p.name).sort(byNewest);

  const swipes = swipe.items
    .filter((s) => {
      const b = s.brand.toLowerCase();
      return s.project === p.name || b === p.name.toLowerCase() || compNames.has(b) || (niche && s.niche.toLowerCase() === niche.toLowerCase());
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const projectTests = tests.items.filter((t) => t.project === p.name).map(toRow).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const openTests = projectTests.filter((t) => OPEN.includes(t.status));
  const doneTests = projectTests.filter((t) => t.status === "afgerond");

  const mentions = mentionsOf(p.name).filter((m) => !/^#/.test(m.text));
  const testUrl = newTestUrl({ project: p.name });

  return (
    <>
      <PageHeader
        title={p.name}
        sub={
          <span className="flex flex-wrap gap-x-3 gap-y-1">
            <span>{niche ? `Niche: ${niche}` : <span className="text-amber-700 dark:text-amber-400">Niche nog invullen in config/watchlist.json</span>}</span>
            {p.website ? <ExtLink href={`https://${p.website.replace(/^https?:\/\//, "")}`}>{p.website.replace(/^https?:\/\//, "")}</ExtLink> : <span>geen website ingevuld</span>}
            <ExtLink href={adLibraryUrlForPage(p.facebookPageId ?? "", p.name)}>Ad Library</ExtLink>
          </span>
        }
      >
        {testUrl && (
          <a href={testUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90">
            + Test voor {p.name}
          </a>
        )}
      </PageHeader>

      {p.todo && <p className="mb-6 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-300">TODO: {p.todo}</p>}

      <Section title={`Tests (${openTests.length} open)`} className="mt-0" action={<Link to="/tests" className="text-sm text-[var(--accent)] hover:underline">Alle tests →</Link>}>
        {projectTests.length === 0 ? (
          <Hint>Nog geen tests voor {p.name}. Klik op <em>+ Test voor {p.name}</em>, of op <em>→ Maak test</em> bij een idee in de briefing.</Hint>
        ) : (
          <>
            {openTests.length ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{openTests.map((t) => <TestCard key={t.id} t={t} />)}</div>
            ) : <Hint>Geen lopende tests. Tijd voor een nieuw idee?</Hint>}
            {doneTests.length > 0 && (
              <>
                <h3 className="mb-2 mt-5 text-sm font-medium text-[var(--ink-2)]">Afgerond</h3>
                <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
                  {doneTests.map((t) => (
                    <li key={t.id} className="p-3.5">
                      <div className="flex flex-wrap items-center gap-x-2 text-sm font-medium">{t.titel} {t.mock && <MockTag />}</div>
                      <p className="mt-0.5 text-sm">{t.les ? <>Les: {t.les}</> : <span className="text-[var(--ink-2)]">Nog geen les ingevuld (reageer op het issue met <code>les: …</code>).</span>}</p>
                      <div className="mt-1 text-xs text-[var(--ink-2)]">{fmtDate(t.updatedAt)}{t.resultaat.tekst ? ` · ${t.resultaat.tekst}` : ""}</div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </Section>

      <Section title="Concurrenten">
        {competitors.length ? (
          <div className="space-y-4">{competitors.map((c) => <CompetitorBlock key={c.name} c={c} />)}</div>
        ) : (
          <Hint>
            Nog geen concurrenten: voeg ze toe in <code>config/watchlist.json</code>, bij {p.name} onder <code>"concurrenten"</code> (naam en
            liefst een <code>facebookPageId</code>). Zie de README, kopje "Een merk toevoegen".
          </Hint>
        )}
      </Section>

      {own.length > 0 && (
        <Section title={`Eigen ads van ${p.name}`}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{own.slice(0, 3).map((a) => <AdCard key={a.id} ad={a} compact />)}</div>
        </Section>
      )}

      <Section title="Swipes" action={<Link to="/swipe" className="text-sm text-[var(--accent)] hover:underline">Swipe file →</Link>}>
        {swipes.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {swipes.slice(0, 8).map((s) => (
              <article key={s.id} className="overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)]">
                <Thumb src={s.screenshotUrl} label={s.brand} kind={s.format} className="aspect-[4/3] w-full" />
                <div className="p-3">
                  <div className="flex items-center gap-2 text-sm font-semibold">{s.brand} {s.mock && <MockTag />}</div>
                  <p className="mt-1 line-clamp-3 text-xs">“{s.hook}”</p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Hint>
            Nog geen swipes voor {p.name}. Kies bij het opslaan van een swipe het project "{p.name}". Swipes verschijnen hier ook als het merk {p.name} is, een van de concurrenten, of
            {niche ? <> de niche "{niche}" heeft</> : <> dezelfde niche heeft (vul eerst de niche in, in <code>config/watchlist.json</code>)</>}.
          </Hint>
        )}
      </Section>

      <Section title="In de briefings">
        {mentions.length ? (
          <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
            {mentions.slice(0, 15).map((m, i) => (
              <li key={i} className="flex gap-3 p-3.5 text-sm">
                <span className="w-16 shrink-0 text-xs text-[var(--ink-2)]">{fmtDate(m.date, { day: "numeric", month: "short" })}</span>
                <span className="prose-brief min-w-0 !text-sm" dangerouslySetInnerHTML={{ __html: renderInline(m.text.replace(/^\[[ xX]\]\s*/, "")) }} />
              </li>
            ))}
          </ul>
        ) : (
          <Hint>{p.name} is nog niet genoemd in een briefing. Zodra de dagelijkse briefing het project noemt, zie je die regels hier.</Hint>
        )}
      </Section>
    </>
  );
}
