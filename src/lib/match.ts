// Vergelijkt testtitels losjes (hoofdletters, leestekens en "…" maken niet uit),
// zodat een test-idee uit de briefing en het issue dat je ervan maakt aan elkaar gekoppeld worden.
const norm = (s: string) => s.toLowerCase().replace(/…$/, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function sameTitle(a: string, b: string): boolean {
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.length >= 15 && long.startsWith(short);
}
