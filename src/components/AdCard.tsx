import type { EnrichedAd } from "../lib/data";
import { settings } from "../lib/data";
import { fmtDate, fmtNumber } from "../lib/format";
import Thumb from "./Thumb";
import { ExtLink, FormatBadge, TagChip } from "./ui";

export default function AdCard({ ad, compact = false }: { ad: EnrichedAd; compact?: boolean }) {
  const longRunner = ad.daysRunning >= settings.longRunnerMinDays && ad.status === "active";
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
      <div className="relative">
        <Thumb src={ad.thumbnailUrl} label={ad.brand} kind={ad.mediaType} className={`w-full ${compact ? "aspect-[16/9]" : "aspect-[4/3]"}`} />
        <div className="absolute left-2 top-2 flex gap-1">
          {longRunner && <span className="rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white">🏆 long-runner</span>}
          {ad.status !== "active" && <span className="rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white">gestopt</span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{ad.brand}</div>
            <div className="text-xs text-[var(--ink-2)]">
              <span className="font-medium text-[var(--ink)]">{ad.daysRunning} {ad.daysRunning === 1 ? "dag" : "dagen"} actief</span> · sinds {fmtDate(ad.firstSeenAt, { day: "numeric", month: "short" })}
            </div>
          </div>
          <FormatBadge type={ad.mediaType} />
        </div>
        {!compact && <p className="line-clamp-3 text-sm leading-snug text-[var(--ink)]/85">{ad.body || ad.title}</p>}
        {compact && <p className="line-clamp-2 text-xs leading-snug text-[var(--ink-2)]">{ad.body || ad.title}</p>}
        {(ad.hooks.length > 0 || ad.angles.length > 0) && (
          <div className="flex flex-wrap gap-1">
            {ad.hooks.map((h) => <TagChip key={h} id={h} kind="hook" />)}
            {!compact && ad.angles.map((a) => <TagChip key={a} id={a} kind="angle" />)}
          </div>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 pt-1 text-xs text-[var(--ink-2)]">
          <span>{ad.reach != null ? `bereik ${fmtNumber(ad.reach)}` : ""}</span>
          <span className="flex gap-3">
            {ad.landingPageUrl && <ExtLink href={ad.landingPageUrl}>Landing</ExtLink>}
            <ExtLink href={ad.adLibraryUrl}>Ad Library</ExtLink>
          </span>
        </div>
      </div>
    </article>
  );
}
