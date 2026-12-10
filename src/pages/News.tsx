import { useState } from "react";
import { news } from "../lib/data";
import { fmtDate } from "../lib/format";
import { Empty, MockTag, PageHeader } from "../components/ui";

export default function News() {
  const [src, setSrc] = useState("");
  const sources = [...new Set(news.items.map((n) => n.source))].sort();
  const list = [...news.items].filter((n) => !src || n.source === src).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const chip = (value: string, label: string) => (
    <button
      key={value || "all"}
      onClick={() => setSrc(value)}
      className={`rounded-full border px-3 py-1 text-sm ${src === value ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]" : "border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)]"}`}
    >
      {label}
    </button>
  );

  return (
    <>
      <PageHeader title="Nieuws" sub="Meta-platformnieuws en blogs over creative strategy, via RSS." />
      <div className="mb-5 flex flex-wrap gap-2">
        {chip("", "Alle bronnen")}
        {sources.map((s) => chip(s, s))}
      </div>
      {list.length === 0 ? (
        <Empty>Nog geen nieuws. Nieuwsfeeds worden in fase 2 toegevoegd.</Empty>
      ) : (
        <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
          {list.map((n) => (
            <li key={n.id}>
              <a href={n.url} target="_blank" rel="noopener noreferrer" className="block px-4 py-3.5 hover:bg-[var(--surface-2)]">
                <div className="flex items-center gap-2 text-xs text-[var(--ink-2)]">
                  <span className="font-medium text-[var(--ink)]">{n.source}</span> · {fmtDate(n.publishedAt)} {n.mock && <MockTag />}
                </div>
                <div className="mt-1 font-medium">{n.title}</div>
                {n.summary && <p className="mt-1 line-clamp-2 text-sm text-[var(--ink-2)]">{n.summary}</p>}
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
