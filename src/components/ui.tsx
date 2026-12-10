import type { ReactNode } from "react";
import { tags } from "../lib/data";
import { MEDIA_LABEL } from "../lib/format";

export function PageHeader({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {sub && <p className="mt-1 text-sm text-[var(--ink-2)]">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-[var(--line)] bg-[var(--surface)] ${className}`}>{children}</div>;
}

export function Section({ title, action, children, className = "" }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`mt-10 ${className}`}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-[var(--line)] px-4 py-8 text-center text-sm text-[var(--ink-2)]">{children}</div>;
}

const FORMAT_DOT: Record<string, string> = { video: "#257de0", image: "#f47230", carousel: "#00b894", ugc: "#8e6bd8", unknown: "#9c9c9c" };

export function FormatBadge({ type }: { type: string }) {
  const key = type in FORMAT_DOT ? type : "unknown";
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-xs font-medium">
      <span className="size-2 rounded-full" style={{ background: FORMAT_DOT[key] }} />
      {key === "ugc" ? "UGC" : (MEDIA_LABEL[key] ?? type)}
    </span>
  );
}

const tagIndex = new Map([...tags.hooks, ...tags.angles].map((t) => [t.id, t]));
export function tagName(id: string): string {
  return tagIndex.get(id)?.name ?? id;
}

export function TagChip({ id, kind }: { id: string; kind?: "hook" | "angle" }) {
  const t = tagIndex.get(id);
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--line)] px-1.5 py-0.5 text-[11px] leading-4 text-[var(--ink-2)]"
      title={kind === "hook" ? "Hook-type" : kind === "angle" ? "Angle" : undefined}
    >
      <span className={`size-1.5 shrink-0 ${kind === "angle" ? "rotate-45" : "rounded-full"}`} style={{ background: t?.color ?? "#9c9c9c" }} />
      {t?.name ?? id}
    </span>
  );
}

export function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-[var(--ink-2)]">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-w-0 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
      >
        <option value="">Alle</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Segmented<T extends string | number>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="inline-flex rounded-lg border border-[var(--line)] bg-[var(--surface)] p-0.5" role="tablist">
      {options.map((o) => (
        <button
          key={String(o.value)}
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-3 py-1.5 text-sm ${o.value === value ? "bg-[var(--surface-2)] font-medium text-[var(--ink)]" : "text-[var(--ink-2)] hover:text-[var(--ink)]"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ExtLink({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`text-[var(--accent)] hover:underline ${className}`}>
      {children}
    </a>
  );
}

export function MockTag() {
  return <span className="rounded bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--ink-2)]">voorbeeld</span>;
}
