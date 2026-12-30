import { useMemo, useState } from "react";
import { ads, adsMode, tags } from "../lib/data";
import { MEDIA_LABEL } from "../lib/format";
import AdCard from "../components/AdCard";
import AdsNotConnected from "../components/AdsNotConnected";
import { Empty, PageHeader, Select } from "../components/ui";

const PAGE = 36;
const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b));

export default function Explorer() {
  // zolang er alleen voorbeelddata is, geen verzonnen ads tonen maar uitleggen wat er nog moet gebeuren
  if (adsMode === "mock") {
    return (
      <>
        <PageHeader title="Ads-explorer" />
        <AdsNotConnected />
      </>
    );
  }
  return <AdList />;
}

function AdList() {
  const [q, setQ] = useState("");
  const [brand, setBrand] = useState("");
  const [niche, setNiche] = useState("");
  const [format, setFormat] = useState("");
  const [hook, setHook] = useState("");
  const [angle, setAngle] = useState("");
  const [status, setStatus] = useState("active");
  const [minDays, setMinDays] = useState("");
  const [sort, setSort] = useState("newest");
  const [shown, setShown] = useState(PAGE);

  const brands = useMemo(() => uniq(ads.map((a) => a.brand)), []);
  const niches = useMemo(() => uniq(ads.map((a) => a.niche)), []);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const min = Number(minDays) || 0;
    const out = ads.filter(
      (a) =>
        (!needle || `${a.brand} ${a.title} ${a.body}`.toLowerCase().includes(needle)) &&
        (!brand || a.brand === brand) &&
        (!niche || a.niche === niche) &&
        (!format || a.mediaType === format) &&
        (!hook || a.hooks.includes(hook)) &&
        (!angle || a.angles.includes(angle)) &&
        (!status || a.status === status) &&
        a.daysRunning >= min,
    );
    const sorters: Record<string, (x: typeof ads[number], y: typeof ads[number]) => number> = {
      newest: (x, y) => y.firstSeenAt.localeCompare(x.firstSeenAt),
      longest: (x, y) => y.daysRunning - x.daysRunning,
      reach: (x, y) => (y.reach ?? 0) - (x.reach ?? 0),
    };
    return out.sort(sorters[sort]);
  }, [q, brand, niche, format, hook, angle, status, minDays, sort]);

  const reset = () => {
    setQ(""); setBrand(""); setNiche(""); setFormat(""); setHook(""); setAngle(""); setStatus(""); setMinDays(""); setShown(PAGE);
  };

  return (
    <>
      <PageHeader title="Ads-explorer" sub={`${list.length} van ${ads.length} ads`} />

      <div className="mb-6 space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <input
          type="search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setShown(PAGE); }}
          placeholder="Zoek in advertentietekst of merk…"
          className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 2xl:grid-cols-8">
          <Select label="Merk" value={brand} onChange={setBrand} options={brands.map((b) => ({ value: b, label: b }))} />
          <Select label="Niche" value={niche} onChange={setNiche} options={niches.map((n) => ({ value: n, label: n }))} />
          <Select label="Format" value={format} onChange={setFormat} options={["video", "image", "carousel"].map((f) => ({ value: f, label: MEDIA_LABEL[f] }))} />
          <Select label="Hook" value={hook} onChange={setHook} options={tags.hooks.map((t) => ({ value: t.id, label: t.name }))} />
          <Select label="Angle" value={angle} onChange={setAngle} options={tags.angles.map((t) => ({ value: t.id, label: t.name }))} />
          <Select label="Status" value={status} onChange={setStatus} options={[{ value: "active", label: "Actief" }, { value: "inactive", label: "Gestopt" }]} />
          <label className="flex flex-col gap-1 text-xs text-[var(--ink-2)]">
            Min. dagen actief
            <input
              type="number"
              min={0}
              inputMode="numeric"
              value={minDays}
              onChange={(e) => setMinDays(e.target.value)}
              placeholder="0"
              className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-[var(--ink-2)]">
            Sorteren
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 text-sm text-[var(--ink)]">
              <option value="newest">Nieuwste</option>
              <option value="longest">Langst actief</option>
              <option value="reach">Hoogste bereik</option>
            </select>
          </label>
        </div>
        <button onClick={reset} className="text-xs text-[var(--accent)] hover:underline">Filters wissen</button>
      </div>

      {list.length === 0 ? (
        <Empty>Geen ads gevonden met deze filters.</Empty>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.slice(0, shown).map((a) => <AdCard key={a.id} ad={a} />)}
          </div>
          {shown < list.length && (
            <div className="mt-6 text-center">
              <button onClick={() => setShown((s) => s + PAGE)} className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm hover:bg-[var(--surface-2)]">
                Meer laden ({list.length - shown})
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
