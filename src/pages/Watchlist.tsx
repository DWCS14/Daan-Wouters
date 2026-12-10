import { Link } from "react-router-dom";
import { ads, projectPath, settings, watchlist, type EnrichedAd } from "../lib/data";
import { daysSince } from "../lib/format";
import type { WatchBrand } from "../lib/types";
import { adLibraryUrlForPage } from "../../scripts/lib/trendtrack";
import Thumb from "../components/Thumb";
import { Card, ExtLink, FormatBadge, PageHeader, Section } from "../components/ui";

function adsFor(b: WatchBrand): EnrichedAd[] {
  return ads.filter((a) => a.watch?.brand === b.name);
}

function BrandCard({ b, competitorOf }: { b: WatchBrand; competitorOf?: string }) {
  const list = adsFor(b);
  const active = list.filter((a) => a.status === "active");
  const fresh = list.filter((a) => daysSince(a.firstSeenAt) <= settings.newAdsWindowDays);
  const longest = [...active].sort((x, y) => y.daysRunning - x.daysRunning)[0];
  const linked = Boolean(b.trendtrackBrandtrackerId || b.facebookPageId);

  return (
    <Card className="flex flex-col p-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-semibold">{b.name}</h3>
          {b.voorstel && <span className="rounded bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-[var(--ink-2)]">voorstel</span>}
        </div>
        <div className="flex flex-wrap gap-x-2 text-xs text-[var(--ink-2)]">
          <span>{[b.niche && b.niche !== "TODO" ? b.niche : null, b.land, competitorOf ? `concurrent van ${competitorOf}` : null].filter(Boolean).join(" · ") || "niche nog invullen"}</span>
          <span className={linked ? "" : "text-amber-700 dark:text-amber-400"} title={linked ? "Gekoppeld aan TrendTrack" : "Nog niet gekoppeld: vul facebookPageId of trendtrackBrandtrackerId in"}>
            {linked ? "· ● gekoppeld" : "· ○ niet gekoppeld"}
          </span>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-lg bg-[var(--surface-2)] py-2">
          <dt className="text-[11px] text-[var(--ink-2)]">Actieve ads</dt>
          <dd className="text-lg font-semibold tabular-nums">{active.length}</dd>
        </div>
        <div className="rounded-lg bg-[var(--surface-2)] py-2">
          <dt className="text-[11px] text-[var(--ink-2)]">Nieuw sinds gisteren</dt>
          <dd className="text-lg font-semibold tabular-nums">{fresh.length}</dd>
        </div>
      </dl>

      {longest ? (
        <div className="mt-3 flex gap-3 rounded-lg border border-[var(--line)] p-2">
          <Thumb src={longest.thumbnailUrl} label="" kind={longest.mediaType} className="size-14 shrink-0 rounded-md" />
          <div className="min-w-0 text-xs">
            <div className="text-[var(--ink-2)]">
              Langstlopend: <span className="font-medium text-[var(--ink)]">{longest.daysRunning} dagen</span>
            </div>
            <div className="mt-0.5 line-clamp-2">{longest.body}</div>
            <div className="mt-1"><FormatBadge type={longest.mediaType} /></div>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-xs text-[var(--ink-2)]">Nog geen ads opgehaald.</p>
      )}

      {b.todo && <p className="mt-3 rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-300">TODO: {b.todo}</p>}

      <div className="mt-auto flex gap-4 pt-3 text-xs">
        <ExtLink href={adLibraryUrlForPage(b.facebookPageId ?? "", b.name)}>Ad Library</ExtLink>
        <ExtLink href="https://app.trendtrack.io/">TrendTrack</ExtLink>
        {b.website && <ExtLink href={`https://${b.website.replace(/^https?:\/\//, "")}`}>Website</ExtLink>}
        {!competitorOf && projectPath(b.name) && (
          <Link to={projectPath(b.name)!} className="ml-auto font-medium text-[var(--accent)] hover:underline">Projectpagina →</Link>
        )}
      </div>
    </Card>
  );
}

export default function Watchlist() {
  return (
    <>
      <PageHeader title="Watchlist" sub={<>Merken uit <code>config/watchlist.json</code>. "Nieuw sinds gisteren" = ads die TrendTrack het afgelopen etmaal voor het eerst zag.</>} />
      {watchlist.groups.map((g, gi) => (
        <Section key={g.id} title={g.name} className={gi === 0 ? "mt-0" : ""}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {g.brands.map((b) => <BrandCard key={b.name} b={b} />)}
          </div>
          {g.brands.some((b) => b.concurrenten !== undefined) && (
            <div className="mt-4 space-y-3">
              {g.brands.filter((b) => b.concurrenten !== undefined).map((b) => (
                <div key={b.name}>
                  <h3 className="mb-2 text-sm font-medium text-[var(--ink-2)]">Concurrenten van {b.name}</h3>
                  {b.concurrenten!.length ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {b.concurrenten!.map((c) => <BrandCard key={c.name} b={c} competitorOf={b.name} />)}
                    </div>
                  ) : (
                    <p className="rounded-xl border border-dashed border-[var(--line)] px-3 py-2.5 text-xs text-[var(--ink-2)]">
                      Nog geen concurrenten. Voeg ze toe in <code>config/watchlist.json</code> onder "concurrenten" (zie README).
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Section>
      ))}
    </>
  );
}
