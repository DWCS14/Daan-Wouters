import { useState } from "react";

const GRADIENTS = [
  "from-sky-200 to-indigo-200 dark:from-sky-900 dark:to-indigo-950",
  "from-amber-100 to-rose-200 dark:from-amber-950 dark:to-rose-950",
  "from-emerald-100 to-teal-200 dark:from-emerald-950 dark:to-teal-950",
  "from-fuchsia-100 to-violet-200 dark:from-fuchsia-950 dark:to-violet-950",
  "from-stone-200 to-zinc-300 dark:from-stone-900 dark:to-zinc-800",
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Thumbnail met nette placeholder als er (nog) geen afbeelding is of hij niet laadt. */
export default function Thumb({ src, label, kind, className = "" }: { src?: string; label: string; kind?: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className={`object-cover ${className}`} />;
  }
  return (
    <div className={`relative grid place-items-center bg-gradient-to-br ${GRADIENTS[hash(label) % GRADIENTS.length]} ${className}`}>
      <span className="px-3 text-center text-sm font-semibold text-black/60 dark:text-white/70">{label}</span>
      {kind === "video" && (
        <span className="absolute bottom-2 right-2 grid size-7 place-items-center rounded-full bg-black/45 text-white">
          <svg viewBox="0 0 24 24" className="ml-0.5 size-3.5" fill="currentColor"><path d="M7 4v16l13-8z" /></svg>
        </span>
      )}
      {kind === "carousel" && (
        <span className="absolute bottom-2 right-2 flex gap-1">
          <span className="size-1.5 rounded-full bg-black/50 dark:bg-white/70" />
          <span className="size-1.5 rounded-full bg-black/25 dark:bg-white/30" />
          <span className="size-1.5 rounded-full bg-black/25 dark:bg-white/30" />
        </span>
      )}
    </div>
  );
}
