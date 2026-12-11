import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ads, adsMode, settings, tags, type EnrichedAd } from "../lib/data";
import { fmtDate, MEDIA_LABEL } from "../lib/format";
import { CATEGORICAL, OTHER_GRAY, SERIES, useIsDark } from "../lib/theme";
import { GROUP_LABEL, inGroup, OTHER, pickSeries, weeklyShares, type Group } from "../lib/weekly";
import TrendArea from "../components/TrendArea";
import LongRunnerRace from "../components/LongRunnerRace";
import type { TagRule } from "../lib/types";
import { Card, Empty, MockTag, PageHeader, Segmented } from "../components/ui";

const DAY = 86_400_000;
const FORMATS = ["video", "image", "carousel"] as const;

function inRange(a: EnrichedAd, from: number, to: number) {
  const t = new Date(a.firstSeenAt).getTime();
  return t > from && t <= to;
}

export default function Dashboard() {
  const [range, setRange] = useState<7 | 30 | 90>(30);
  const dark = useIsDark();
  const c = dark ? SERIES.dark : SERIES.light;

  const d = useMemo(() => {
    const now = Date.now();
    const from = now - range * DAY;
    const prevFrom = from - range * DAY;
    const cur = ads.filter((a) => inRange(a, from, now));
    const prev = ads.filter((a) => inRange(a, prevFrom, from));

    // formats per bucket (dag bij 7d, week bij 30/90d)
    const bucketDays = range === 7 ? 1 : 7;
    const nBuckets = Math.ceil(range / bucketDays);
    const buckets = Array.from({ length: nBuckets }, (_, i) => {
      const end = now - (nBuckets - 1 - i) * bucketDays * DAY;
      const start = end - bucketDays * DAY;
      const inB = ads.filter((a) => inRange(a, start, end));
      const row: Record<string, number | string> = {
        label: fmtDate(new Date(start + DAY).toISOString(), { day: "numeric", month: "short" }),
        total: inB.length,
      };
      for (const f of FORMATS) row[f] = inB.filter((a) => a.mediaType === f).length;
      return row;
    });

    const count = (list: EnrichedAd[], key: "hooks" | "angles", id: string) => list.filter((a) => a[key].includes(id)).length;
    const rank = (rules: TagRule[], key: "hooks" | "angles") =>
      rules
        .map((r) => {
          const now = count(cur, key, r.id);
          const before = count(prev, key, r.id);
          // aandeel in % zodat periodes met meer/minder ads eerlijk te vergelijken zijn
          const share = cur.length ? (now / cur.length) * 100 : 0;
          const prevShare = prev.length ? (before / prev.length) * 100 : 0;
          return { id: r.id, name: r.name, color: r.color, now, share, delta: share - prevShare };
        })
        .sort((a, b) => b.now - a.now);

    const byBrand = new Map<string, number>();
    for (const a of cur) byBrand.set(a.brand, (byBrand.get(a.brand) ?? 0) + 1);

    return {
      cur,
      prev,
      buckets,
      hooks: rank(tags.hooks, "hooks"),
      angles: rank(tags.angles, "angles"),
      brands: [...byBrand.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12),
      active: ads.filter((a) => a.status === "active").length,
      lrCount: ads.filter((a) => a.status === "active" && a.daysRunning >= settings.longRunnerMinDays).length,
      videoShare: cur.length ? Math.round((cur.filter((a) => a.mediaType === "video").length / cur.length) * 100) : 0,
      prevVideoShare: prev.length ? Math.round((prev.filter((a) => a.mediaType === "video").length / prev.length) * 100) : 0,
    };
  }, [range]);

  return (
    <>
      <PageHeader title="Dashboard" sub="Trends in de opgehaalde ads. 'Nieuw' = voor het eerst gezien in de gekozen periode.">
        <Segmented value={range} onChange={setRange} options={[{ value: 7, label: "7 dagen" }, { value: 30, label: "30 dagen" }, { value: 90, label: "90 dagen" }]} />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Nieuwe ads" value={d.cur.length} sub={`vorige periode: ${d.prev.length}`} />
        <Stat label="Actieve ads" value={d.active} sub="nu actief" />
        <Stat label="Long-runners" value={d.lrCount} sub={`actief ≥ ${settings.longRunnerMinDays} dagen`} />
        <Stat label="Aandeel video" value={`${d.videoShare}%`} sub={`vorige periode: ${d.prevVideoShare}%`} />
      </div>

      <Card className="mt-6 p-5">
        <h2 className="text-sm font-semibold">Nieuwe ads per format, aandeel per {range === 7 ? "dag" : "week"}</h2>
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-[var(--ink-2)]">
          {FORMATS.map((f) => (
            <span key={f} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: c[f] }} />
              {MEDIA_LABEL[f]}
            </span>
          ))}
        </div>
        {d.cur.length === 0 ? (
          <div className="mt-4"><Empty>Geen nieuwe ads in deze periode.</Empty></div>
        ) : (
          <div className="mt-3 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.buckets} stackOffset="expand" margin={{ top: 4, right: 4, bottom: 0, left: -12 }} barCategoryGap="18%">
                <CartesianGrid vertical={false} stroke={c.grid} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: c.axis }} tickLine={false} axisLine={{ stroke: c.grid }} interval="preserveStartEnd" />
                <YAxis tickFormatter={(v: number) => `${Math.round(v * 100)}%`} tick={{ fontSize: 11, fill: c.axis }} tickLine={false} axisLine={false} ticks={[0, 0.5, 1]} />
                <Tooltip
                  cursor={{ fill: dark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)" }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload as Record<string, number>;
                    return (
                      <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs shadow-lg">
                        <div className="mb-1 font-medium">vanaf {label} · {row.total} nieuwe ads</div>
                        {FORMATS.map((f) => (
                          <div key={f} className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm" style={{ background: c[f] }} />{MEDIA_LABEL[f]}</span>
                            <span className="tabular-nums">{row[f]} ({row.total ? Math.round((row[f] / row.total) * 100) : 0}%)</span>
                          </div>
                        ))}
                      </div>
                    );
                  }}
                />
                {FORMATS.map((f, i) => (
                  <Bar key={f} dataKey={f} stackId="f" fill={c[f]} stroke={c.surface} strokeWidth={1} radius={i === FORMATS.length - 1 ? [4, 4, 0, 0] : 0} isAnimationActive={false} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <RankCard title="Hook-types" items={d.hooks} total={d.cur.length} />
        <RankCard title="Angles" items={d.angles} total={d.cur.length} />
      </div>

      <OverTime />

      <div className="mt-6">
        <Card className="p-5">
          <h2 className="text-sm font-semibold">Nieuwe ads per merk</h2>
          {d.brands.length === 0 ? (
            <div className="mt-3"><Empty>Geen nieuwe ads in deze periode.</Empty></div>
          ) : (
            <ul className="mt-3 space-y-1.5">
              {d.brands.map(([brand, n]) => (
                <li key={brand} className="grid grid-cols-[8rem_1fr_2rem] items-center gap-3 text-sm" title={`${brand}: ${n} nieuwe ads`}>
                  <span className="truncate">{brand}</span>
                  <span className="h-3 rounded-r-[4px]" style={{ width: `${(n / d.brands[0][1]) * 100}%`, background: c.bar }} />
                  <span className="text-right tabular-nums text-[var(--ink-2)]">{n}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub: string }) {
  return (
    <Card className="p-4">
      <div className="text-xs text-[var(--ink-2)]">{label}</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight">{value}</div>
      <div className="mt-0.5 text-xs text-[var(--ink-2)]">{sub}</div>
    </Card>
  );
}

function RankCard({ title, items, total }: { title: string; items: { id: string; name: string; color: string; now: number; share: number; delta: number }[]; total: number }) {
  const max = Math.max(1, ...items.map((i) => i.share));
  const dark = useIsDark();
  const c = dark ? SERIES.dark : SERIES.light;
  return (
    <Card className="p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className="text-xs text-[var(--ink-2)]">% van nieuwe ads · verschil met vorige periode</span>
      </div>
      {total === 0 ? (
        <div className="mt-3"><Empty>Geen nieuwe ads in deze periode.</Empty></div>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {items.map((i) => {
            const up = i.delta >= 2;
            const down = i.delta <= -2;
            return (
              <li key={i.id} className="grid grid-cols-[7.5rem_1fr_2.5rem_3rem] items-center sm:grid-cols-[9.5rem_1fr_3rem_3.5rem] gap-3 text-sm" title={`${i.name}: ${i.now} ads (${Math.round(i.share)}%), ${i.delta >= 0 ? "+" : ""}${Math.round(i.delta)} procentpunt`}>
                <span className="truncate">{i.name}</span>
                <span className="h-3 rounded-r-[4px]" style={{ width: `${(i.share / max) * 100}%`, background: c.bar, minWidth: i.now ? 2 : 0 }} />
                <span className="text-right tabular-nums">{Math.round(i.share)}%</span>
                <span className={`text-right text-xs tabular-nums ${up ? "text-emerald-700 dark:text-emerald-400" : down ? "text-red-600 dark:text-red-400" : "text-[var(--ink-2)]"}`}>
                  {up ? "▲" : down ? "▼" : "–"} {Math.abs(Math.round(i.delta))}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

// ---------- verloop over tijd + long-runner race ----------
function OverTime() {
  const [kind, setKind] = useState<"hooks" | "angles">("hooks");
  const [weeks, setWeeks] = useState<8 | 12>(12);
  const [group, setGroup] = useState<Group>("alle");
  const [table, setTable] = useState(false);
  const dark = useIsDark();
  const pal = dark ? CATEGORICAL.dark : CATEGORICAL.light;
  const gray = dark ? OTHER_GRAY.dark : OTHER_GRAY.light;

  const rules = kind === "hooks" ? tags.hooks : tags.angles;
  // series (en dus kleuren) hangen niet af van periode of groep: een kleur blijft bij hetzelfde type
  const series = useMemo(() => pickSeries(ads, rules, kind), [kind, rules]);
  const filtered = useMemo(() => ads.filter((a) => inGroup(a, group)), [group]);
  const rows = useMemo(() => weeklyShares(filtered, series, kind), [filtered, series, kind]);
  const visibleRows = rows.slice(rows.length - weeks);
  const total = visibleRows.reduce((n, r) => n + r.n, 0);

  const racers = useMemo(
    () => filtered.filter((a) => a.status === "active").sort((a, b) => b.daysRunning - a.daysRunning).slice(0, 10),
    [filtered],
  );
  const kindLabel = kind === "hooks" ? "hook-types" : "angles";

  return (
    <section className="mt-10">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-semibold">Verloop over tijd {adsMode === "mock" && <MockTag />}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented value={kind} onChange={setKind} options={[{ value: "hooks", label: "Hook-types" }, { value: "angles", label: "Angles" }]} />
          <Segmented value={weeks} onChange={setWeeks} options={[{ value: 8, label: "8 weken" }, { value: 12, label: "12 weken" }]} />
          <select
            value={group}
            onChange={(e) => setGroup(e.target.value as Group)}
            aria-label="Groep"
            className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 text-sm"
          >
            {(Object.keys(GROUP_LABEL) as Group[]).map((g) => <option key={g} value={g}>{GROUP_LABEL[g]}</option>)}
          </select>
        </div>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold">Aandeel {kindLabel} in nieuwe ads, per week</h3>
          <button onClick={() => setTable((v) => !v)} className="text-xs text-[var(--accent)] hover:underline">
            {table ? "Toon grafiek" : "Toon als tabel"}
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--ink-2)]">
          {series.map((s) => (
            <span key={s.id} className="flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-sm"
                style={s.id === OTHER ? { background: `repeating-linear-gradient(45deg, ${gray} 0 3px, transparent 3px 5px)` } : { background: pal[s.slot] }}
              />
              {s.name}
            </span>
          ))}
        </div>

        {total === 0 ? (
          <div className="mt-4"><Empty>Geen nieuwe ads in deze periode{group !== "alle" ? " voor deze groep" : ""}.</Empty></div>
        ) : table ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[32rem] text-xs tabular-nums">
              <thead>
                <tr className="text-left text-[var(--ink-2)]">
                  <th className="py-1.5 pr-3 font-medium">Week</th>
                  <th className="py-1.5 pr-3 text-right font-medium">Ads</th>
                  {series.map((s) => <th key={s.id} className="py-1.5 pr-3 text-right font-medium">{s.name}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {visibleRows.map((r) => (
                  <tr key={r.label}>
                    <td className="py-1.5 pr-3">{r.label}</td>
                    <td className="py-1.5 pr-3 text-right">{r.n}</td>
                    {r.shares.map((v, i) => <td key={i} className="py-1.5 pr-3 text-right">{r.tagged ? `${Math.round(v * 100)}%` : "–"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-3">
            <TrendArea
              rows={rows}
              series={series}
              weeks={weeks}
              ariaLabel={`Aandeel ${kindLabel} per week over de laatste ${weeks} weken, ${GROUP_LABEL[group]}. Gebruik "Toon als tabel" voor de cijfers.`}
            />
          </div>
        )}
        <p className="mt-2 text-xs text-[var(--ink-2)]">
          Op basis van de startdatum (firstSeenAt) van {total} nieuwe ads. Een ad met meerdere {kindLabel} telt verdeeld mee; ads zonder herkend type tellen niet mee.
          {series.some((s) => s.id !== OTHER) && <>De {series.filter((s) => s.id !== OTHER).length} meest voorkomende {kindLabel} hebben een eigen kleur, de rest valt onder "Overig".</>}
          {total > 0 && total < 40 && <strong className="font-medium text-[var(--ink)]"> Let op: weinig ads in deze selectie, dus de percentages schommelen sterk per week.</strong>}
        </p>
      </Card>

      <Card className="mt-6 p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold">Long-runner race: top 10 actieve ads op dagen actief</h3>
          <span className="flex items-center gap-1.5 text-xs text-[var(--ink-2)]">
            <span className="inline-block h-3 border-l border-dashed border-[var(--ink-2)]" /> grens long-runner ({settings.longRunnerMinDays} dagen)
          </span>
        </div>
        {racers.length ? (
          <LongRunnerRace list={racers} threshold={settings.longRunnerMinDays} />
        ) : (
          <Empty>Geen actieve ads{group !== "alle" ? " voor deze groep" : ""}.</Empty>
        )}
      </Card>
    </section>
  );
}
