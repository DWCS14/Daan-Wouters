import type { ReactNode } from "react";
import { brandtrackers, githubUrl, meta, settings, sources, tags, watchlist } from "../lib/data";
import { fmtDate, fmtDateTime } from "../lib/format";
import { Card, ExtLink, PageHeader, Section } from "../components/ui";

function EditLink({ file }: { file: string }) {
  const url = githubUrl(`edit/main/${file}`);
  return url ? <ExtLink href={url} className="text-sm">Bewerken op GitHub →</ExtLink> : <code className="text-xs text-[var(--ink-2)]">{file}</code>;
}

function Row({ children, off }: { children: ReactNode; off?: boolean }) {
  return <li className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm ${off ? "opacity-50" : ""}`}>{children}</li>;
}

const SOURCE_LABEL: Record<string, string> = { youtube: "YouTube", news: "Nieuws", trendtrack: "TrendTrack", metaAdLibrary: "Meta Ad Library" };

function MetaAdLibraryCard() {
  const cfg = settings.metaAdLibrary;
  const st = meta?.sources.metaAdLibrary;
  const info = meta?.metaAdLibrary;
  const linked = Boolean(st && st.status !== "mock");
  const pages = watchlist.groups.flatMap((g) => g.brands.flatMap((b) => [b, ...(b.concurrenten ?? [])])).filter((b) => /^\d+$/.test(b.facebookPageId ?? "")).length;
  const exp = info?.tokenExpiresAt ? new Date(info.tokenExpiresAt) : null;
  const daysLeft = exp ? Math.floor((exp.getTime() - Date.now()) / 86_400_000) : null;

  let tokenNote: ReactNode;
  if (!linked) {
    tokenNote = <>Nog geen token. Een long-lived token verloopt na ca. 60 dagen; deze pagina waarschuwt zodra het bijna zover is.</>;
  } else if (exp && daysLeft != null && daysLeft < 0) {
    tokenNote = <strong className="text-red-700 dark:text-red-400">⚠️ Token is verlopen op {fmtDate(exp.toISOString())}. Maak een nieuw token en zet het in de secret META_ADLIB_TOKEN (zie README).</strong>;
  } else if (exp && daysLeft != null && daysLeft <= 7) {
    tokenNote = <strong className="text-amber-700 dark:text-amber-400">⚠️ Token verloopt over {daysLeft} {daysLeft === 1 ? "dag" : "dagen"} ({fmtDate(exp.toISOString())}). Vernieuw het en werk de secret META_ADLIB_TOKEN bij (zie README).</strong>;
  } else if (exp) {
    tokenNote = <>Token geldig tot {fmtDate(exp.toISOString())} (nog {daysLeft} dagen). Je krijgt hier 7 dagen van tevoren een waarschuwing.</>;
  } else {
    tokenNote = <>Vervaldatum van het token is niet bekend. Vernieuw een long-lived token voor de zekerheid ca. elke 60 dagen.</>;
  }

  return (
    <Card className="mt-4 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">Meta Ad Library</h2>
        <span className="text-xs text-[var(--ink-2)]">{st ? (STATUS[st.status] ?? st.status) : "🧪 nog niet gekoppeld"}{st?.message ? ` – ${st.message}` : ""}</span>
      </div>
      <ul className="mt-2 space-y-1 text-xs text-[var(--ink-2)]">
        <li>Dagelijks ophalen: <span className="text-[var(--ink)]">{cfg?.dailyRunEnabled ? "aan" : "uit"}</span> · max {cfg?.maxAdsPerBrand ?? "–"} ads per merk · {cfg?.countries.length ?? 0} EU-landen · status {cfg?.activeStatus ?? "–"}</li>
        <li>Merken met een <code>facebookPageId</code>: <span className="text-[var(--ink)]">{pages}</span>{pages === 0 && " – vul die in, in config/watchlist.json, anders wordt er niets opgehaald"}</li>
        {info?.mode === "live" && <li>Laatste run: {info.adsFetched} ads van {info.brands} merken · {info.requests} requests</li>}
        <li>{tokenNote}</li>
      </ul>
    </Card>
  );
}

const STATUS: Record<string, string> = { ok: "✅ ok", error: "⚠️ fout", mock: "🧪 voorbeelddata", skipped: "⏭️ overgeslagen" };

export default function Sources() {
  return (
    <>
      <PageHeader title="Bronnen" sub="Alleen-lezen overzicht van je config-bestanden. Aanpassen doe je in de bestanden zelf (uitleg onderaan)." />

      {meta && (
        <Card className="p-4">
          <h2 className="mb-2 text-sm font-semibold">Status laatste run · {fmtDateTime(meta.lastRun)}</h2>
          <ul className="grid gap-2 text-sm sm:grid-cols-3">
            {Object.entries(meta.sources).map(([k, s]) => (
              <li key={k} className="rounded-lg bg-[var(--surface-2)] px-3 py-2">
                <div className="font-medium">{SOURCE_LABEL[k] ?? k}</div>
                <div className="text-xs text-[var(--ink-2)]">{STATUS[s.status] ?? s.status}{s.message ? ` – ${s.message}` : ""}</div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-[var(--ink-2)]">
            TrendTrack vandaag: {meta.trendtrack.requests} requests · {meta.trendtrack.adsFetched} ads · {meta.trendtrack.creditsUsed} credits gebruikt
            {meta.trendtrack.creditsRemaining != null ? ` · ${meta.trendtrack.creditsRemaining} over` : ""} · max {meta.trendtrack.dailyMaxAds} ads/dag
          </p>
        </Card>
      )}

      <MetaAdLibraryCard />

      <Section title={`YouTube-kanalen (${sources.youtube.length})`} action={<EditLink file="config/sources.json" />}>
        <Card><ul className="divide-y divide-[var(--line)]">
          {sources.youtube.map((c) => (
            <Row key={c.name} off={!c.enabled}>
              <span>{c.favorite ? "★ " : ""}{c.name}</span>
              <span className="text-xs text-[var(--ink-2)]">{c.channelId || "channel-ID volgt in fase 2"}</span>
            </Row>
          ))}
        </ul></Card>
      </Section>

      <Section title={`Nieuwsfeeds (${sources.news.length})`} action={<EditLink file="config/sources.json" />}>
        <Card><ul className="divide-y divide-[var(--line)]">
          {sources.news.length ? sources.news.map((n) => (
            <Row key={n.feedUrl} off={!n.enabled}><span>{n.name}</span><span className="truncate text-xs text-[var(--ink-2)]">{n.feedUrl}</span></Row>
          )) : <Row><span className="text-[var(--ink-2)]">Nog geen feeds: wacht op jouw goedkeuring (fase 2).</span></Row>}
        </ul></Card>
      </Section>

      <div className="grid gap-x-6 lg:grid-cols-2">
        <Section title={`X-accounts (${sources.x.length})`} action={<EditLink file="config/sources.json" />}>
          <Card><ul className="max-h-96 divide-y divide-[var(--line)] overflow-y-auto">
            {sources.x.map((a) => (
              <Row key={a.handle} off={!a.enabled}><span>@{a.handle}</span><span className="text-xs text-[var(--ink-2)]">{a.category}</span></Row>
            ))}
          </ul></Card>
        </Section>
        <Section title={`LinkedIn (${sources.linkedin.length})`} action={<EditLink file="config/sources.json" />}>
          <Card><ul className="divide-y divide-[var(--line)]">
            {sources.linkedin.map((p) => (
              <Row key={p.name} off={!p.enabled}><span>{p.name}</span><span className="text-xs text-[var(--ink-2)]">{p.profileUrl ? "URL ✓" : "URL ontbreekt"}</span></Row>
            ))}
          </ul></Card>
        </Section>
      </div>

      <Section title="Watchlist" action={<EditLink file="config/watchlist.json" />}>
        <div className="grid gap-4 lg:grid-cols-2">
          {watchlist.groups.map((g) => (
            <Card key={g.id}>
              <div className="border-b border-[var(--line)] px-4 py-2 text-sm font-medium">{g.name}</div>
              <ul className="divide-y divide-[var(--line)]">
                {g.brands.map((b) => (
                  <Row key={b.name}>
                    <span>{b.name}{b.voorstel ? <span className="ml-2 text-xs text-[var(--ink-2)]">(voorstel)</span> : null}</span>
                    <span className="text-xs text-[var(--ink-2)]">{b.trendtrackBrandtrackerId || b.facebookPageId ? "gekoppeld" : "niet gekoppeld"}</span>
                  </Row>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </Section>

      <Section title={`TrendTrack-brandtrackers (${brandtrackers.length})`}>
        <Card>
          {brandtrackers.length ? (
            <ul className="divide-y divide-[var(--line)]">
              {brandtrackers.map((b) => {
                const linked = watchlist.groups.some((g) => g.brands.some((w) => w.trendtrackBrandtrackerId === b.id || (w.concurrenten ?? []).some((c) => c.trendtrackBrandtrackerId === b.id)));
                return (
                  <Row key={b.id}>
                    <span>{b.name}{b.activeAds != null ? <span className="ml-2 text-xs text-[var(--ink-2)]">{b.activeAds} actieve ads</span> : null}</span>
                    <span className="flex items-center gap-3 text-xs text-[var(--ink-2)]">
                      <code className="select-all">{b.id}</code>
                      <span>{linked ? "in watchlist" : "niet in watchlist"}</span>
                    </span>
                  </Row>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-3 text-sm text-[var(--ink-2)]">Verschijnt na de eerste TrendTrack-run. Kopieer dan de ID naar <code>trendtrackBrandtrackerId</code> in <code>config/watchlist.json</code> om een merk te koppelen.</p>
          )}
        </Card>
      </Section>

      <Section title="Tags (hook-types en angles)" action={<EditLink file="config/tags.json" />}>
        <div className="grid gap-4 lg:grid-cols-2">
          {([["Hook-types", tags.hooks], ["Angles", tags.angles]] as const).map(([title, list]) => (
            <Card key={title}>
              <div className="border-b border-[var(--line)] px-4 py-2 text-sm font-medium">{title}</div>
              <ul className="divide-y divide-[var(--line)]">
                {list.map((t) => (
                  <li key={t.id} className="px-4 py-2 text-sm">
                    <span className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: t.color }} />{t.name}</span>
                    <span className="mt-0.5 block text-xs text-[var(--ink-2)]">{[...t.keywords, ...t.patterns.map((p) => `/${p}/`)].join(" · ") || "–"}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </Section>

      <Section title="Hoe voeg ik iets toe?">
        <Card className="space-y-3 p-5 text-sm leading-relaxed">
          <p><strong>Op GitHub (makkelijkst):</strong> open het bestand via "Bewerken op GitHub", klik op het potlood-icoon, pas aan en klik op <em>Commit changes</em>. De site wordt daarna binnen ±2 minuten opnieuw gebouwd.</p>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>YouTube-kanaal:</strong> <code>config/sources.json</code> → <code>youtube</code>, voeg <code>{`{ "name": "...", "channelId": "UC...", "favorite": false, "enabled": true }`}</code> toe.</li>
            <li><strong>X-account:</strong> <code>config/sources.json</code> → <code>x</code>: <code>{`{ "handle": "naam", "category": "ads-creative", "enabled": true }`}</code></li>
            <li><strong>Merk:</strong> <code>config/watchlist.json</code> → kies een groep → <code>brands</code>.</li>
            <li><strong>Tag-regel:</strong> <code>config/tags.json</code> → voeg trefwoorden toe aan <code>keywords</code>.</li>
          </ul>
          <p className="text-[var(--ink-2)]">Let op de komma's tussen items: één komma te veel of te weinig maakt het bestand ongeldig. Zie README.md voor voorbeelden.</p>
        </Card>
      </Section>
    </>
  );
}
