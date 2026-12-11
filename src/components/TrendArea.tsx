// 100%-gestapelde vlakgrafiek in eigen SVG (geen extra bibliotheek).
// Bij het wisselen van periode, type of filter schuiven de vlakken vloeiend naar hun nieuwe vorm;
// met "minder beweging" (prefers-reduced-motion) springt hij direct.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { fmtDate } from "../lib/format";
import { CATEGORICAL, OTHER_GRAY, SERIES, useIsDark, useReducedMotion } from "../lib/theme";
import { MAX_WEEKS, OTHER, type Series, type WeekRow } from "../lib/weekly";

const H = 240;
const M = { top: 8, right: 8, bottom: 24, left: 38 };
const DURATION = 550;

interface Frame {
  start: number; // eerste zichtbare weekindex (mag een breuk zijn tijdens de animatie)
  tops: number[][]; // [serie][week] cumulatieve bovenkant 0..1
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function toFrame(rows: WeekRow[], weeks: number): Frame {
  const tops = rows[0]?.shares.map(() => [] as number[]) ?? [];
  rows.forEach((r) => {
    let acc = 0;
    r.shares.forEach((s, i) => {
      acc += s;
      tops[i]!.push(r.tagged ? acc : 0);
    });
  });
  return { start: MAX_WEEKS - weeks, tops };
}

function lerpFrame(a: Frame, b: Frame, t: number): Frame {
  // verschilt het aantal series (ander type gekozen), dan begint de animatie vanaf een vlakke lijn
  const same = a.tops.length === b.tops.length;
  return {
    start: a.start + (b.start - a.start) * t,
    tops: b.tops.map((row, i) => row.map((v, w) => (same ? a.tops[i]![w]! : 0) * (1 - t) + v * t)),
  };
}

export default function TrendArea({ rows, series, weeks, ariaLabel }: { rows: WeekRow[]; series: Series[]; weeks: number; ariaLabel: string }) {
  const dark = useIsDark();
  const reduce = useReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(600);
  const target = toFrame(rows, weeks);
  const [frame, setFrame] = useState<Frame>(target);
  const shown = useRef<Frame>(target);
  const [hover, setHover] = useState<number | null>(null);
  const key = JSON.stringify(target);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const from = shown.current;
    if (reduce) {
      shown.current = target;
      setFrame(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / DURATION);
      const f = lerpFrame(from, target, ease(t));
      shown.current = f;
      setFrame(f);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reduce]);

  const c = dark ? SERIES.dark : SERIES.light;
  const pal = dark ? CATEGORICAL.dark : CATEGORICAL.light;
  const gray = dark ? OTHER_GRAY.dark : OTHER_GRAY.light;
  const colorOf = (s: Series) => (s.id === OTHER ? gray : pal[s.slot]!);

  const iw = Math.max(50, W - M.left - M.right);
  const ih = H - M.top - M.bottom;
  const span = Math.max(1, MAX_WEEKS - 1 - frame.start);
  const x = (w: number) => M.left + ((w - frame.start) / span) * iw;
  const y = (v: number) => M.top + (1 - v) * ih;

  // weken zonder ads met een herkend type: daar wordt niets getekend (geen verzonnen vorm)
  const runs: number[][] = [];
  let cur: number[] = [];
  rows.forEach((r, w) => {
    if (r.tagged) cur.push(w);
    else if (cur.length) { runs.push(cur); cur = []; }
  });
  if (cur.length) runs.push(cur);

  const areaPath = (i: number) =>
    runs
      .map((run) => {
        const top = run.map((w) => `${x(w)},${y(frame.tops[i]?.[w] ?? 0)}`);
        const bottom = run.map((w) => `${x(w)},${y(i ? (frame.tops[i - 1]?.[w] ?? 0) : 0)}`).reverse();
        if (run.length === 1) {
          // losse week: smalle strook zodat hij zichtbaar blijft
          const w = run[0]!;
          const half = Math.min(6, iw / span / 4);
          return `M${x(w) - half},${y(frame.tops[i]?.[w] ?? 0)}H${x(w) + half}V${y(i ? (frame.tops[i - 1]?.[w] ?? 0) : 0)}H${x(w) - half}Z`;
        }
        return `M${top.join("L")}L${bottom.join("L")}Z`;
      })
      .join("");

  const firstVisible = Math.ceil(frame.start - 1e-6);
  const visible = rows.map((_, w) => w).filter((w) => w >= firstVisible);
  const labelEvery = iw / visible.length < 44 ? 2 : 1;

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
    const px = e.clientX - r.left;
    const w = Math.round(frame.start + ((px - M.left) / iw) * span);
    setHover(Math.max(firstVisible, Math.min(MAX_WEEKS - 1, w)));
  }

  const hv = hover != null ? rows[hover] : null;
  const tipLeft = hover != null ? x(hover) : 0;

  return (
    <div ref={wrap} className="relative">
      <svg width={W} height={H} role="img" aria-label={ariaLabel} className="block select-none">
        <defs>
          <clipPath id="trend-clip">
            <rect x={M.left} y={M.top - 1} width={iw} height={ih + 2} />
          </clipPath>
          <pattern id="trend-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill={gray} />
            <line x1="0" y1="0" x2="0" y2="6" stroke={c.surface} strokeWidth="1.5" strokeOpacity="0.7" />
          </pattern>
        </defs>

        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={M.left} x2={M.left + iw} y1={y(v)} y2={y(v)} stroke={c.grid} />
            <text x={M.left - 6} y={y(v)} dy="0.32em" textAnchor="end" fontSize="11" fill={c.axis}>{v * 100}%</text>
          </g>
        ))}

        <g clipPath="url(#trend-clip)">
          {series.map((s, i) => (
            <path
              key={s.id}
              d={areaPath(i)}
              fill={s.id === OTHER ? "url(#trend-hatch)" : colorOf(s)}
              stroke={c.surface}
              strokeWidth={2}
              strokeLinejoin="round"
              opacity={hover != null ? 0.92 : 1}
            />
          ))}
        </g>

        {visible.map((w, k) =>
          k % labelEvery === (visible.length - 1) % labelEvery ? (
            <text key={w} x={x(w)} y={H - 6} textAnchor={w === visible[0] ? "start" : w === MAX_WEEKS - 1 ? "end" : "middle"} fontSize="11" fill={c.axis}>
              {rows[w]!.label}
            </text>
          ) : null,
        )}

        {hover != null && (
          <line x1={tipLeft} x2={tipLeft} y1={M.top} y2={M.top + ih} stroke={dark ? "#efefef" : "#191919"} strokeOpacity="0.55" strokeWidth="1" />
        )}

        <rect
          x={M.left}
          y={M.top}
          width={iw}
          height={ih}
          fill="transparent"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>

      {hv && (
        <div
          className="pointer-events-none absolute top-2 z-10 w-52 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs shadow-lg"
          style={{ left: tipLeft > W / 2 ? tipLeft - 216 : tipLeft + 12 }}
        >
          <div className="mb-1 font-medium">
            {hv.label} · vanaf {fmtDate(hv.start.toISOString(), { day: "numeric", month: "short" })}
          </div>
          <div className="mb-1.5 text-[var(--ink-2)]">{hv.n} nieuwe ads, {hv.tagged} met herkend type</div>
          {hv.tagged ? (
            [...series].reverse().map((s) => {
              const i = series.indexOf(s);
              return (
                <div key={s.id} className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="size-2 shrink-0 rounded-sm" style={{ background: s.id === OTHER ? gray : colorOf(s) }} />
                    <span className="truncate">{s.name}</span>
                  </span>
                  <span className="tabular-nums">{Math.round(hv.shares[i]! * 100)}%</span>
                </div>
              );
            })
          ) : (
            <div className="text-[var(--ink-2)]">Geen ads met een herkend type in deze week.</div>
          )}
        </div>
      )}
    </div>
  );
}
