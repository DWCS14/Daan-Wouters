import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ads, settings, tags, type EnrichedAd } from "../lib/data";
import { fmtDate, MEDIA_LABEL } from "../lib/format";
import { SERIES, useIsDark } from "../lib/theme";
import type { TagRule } from "../lib/types";
import { Card, Empty, PageHeader, Segmented } from "../components/ui";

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
      longRunners: ads.filter((a) => a.status === "active").sort((a, b) => b.daysRunning - a.daysRunning).slice(0, 10),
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

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold">Long-runners: langst actieve ads</h2>
          <ol className="mt-3 divide-y divide-[var(--line)]">
            {d.longRunners.map((a, i) => (
              <li key={a.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="w-5 text-right tabular-nums text-[var(--ink-2)]">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{a.brand}</div>
                  <div className="truncate text-xs text-[var(--ink-2)]">{a.body}</div>
                </div>
                <span className="text-xs text-[var(--ink-2)]">{MEDIA_LABEL[a.mediaType]}</span>
                <span className="w-16 text-right font-medium tabular-nums">{a.daysRunning} d</span>
              </li>
            ))}
          </ol>
        </Card>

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
