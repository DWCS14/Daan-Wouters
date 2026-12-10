const DAY = 86_400_000;

export function fmtDate(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }): string {
  if (!iso) return "–";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("nl-NL", opts);
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "–";
  return new Date(iso).toLocaleString("nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function relative(iso: string | null | undefined): string {
  if (!iso) return "–";
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / DAY);
  if (diff < 3_600_000) return `${Math.max(1, Math.round(diff / 60_000))} min geleden`;
  if (diff < DAY) return `${Math.round(diff / 3_600_000)} uur geleden`;
  if (days === 1) return "gisteren";
  if (days < 30) return `${days} dagen geleden`;
  return fmtDate(iso);
}

export function fmtNumber(n: number | null | undefined): string {
  if (n == null) return "–";
  return new Intl.NumberFormat("nl-NL", { notation: n >= 10_000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(n);
}

export function daysSince(iso: string): number {
  return (Date.now() - new Date(iso).getTime()) / DAY;
}

export const MEDIA_LABEL: Record<string, string> = {
  video: "Video",
  image: "Image",
  carousel: "Carousel",
  unknown: "Onbekend",
};
