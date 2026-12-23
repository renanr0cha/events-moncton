/** The tide chart: one column a day, as high as the day is busy. Used by the page and its script. */
export const DAYS = 21;
export const COLUMN = 100;
export const HEIGHT = 200;
/** Steps a crest can take. The style sheet has one rule for each, with the same heights as y(). */
export const LEVELS = 12;

/** A square root keeps one very busy Saturday from flattening every other day. */
export function level(count: number, most: number): number {
  if (!count) return 0;
  return Math.max(2, Math.round(Math.sqrt(count / Math.max(most, 4)) * LEVELS));
}

const y = (l: number) => (HEIGHT / 100) * (88 - (l / LEVELS) * 78);

/** A smooth line through the crests. It climbs steeply into the first day, like the bore itself. */
export function tidePath(levels: number[], closed: boolean): string {
  const points = levels.map((l, i) => [i * COLUMN + COLUMN / 2, y(l)] as const);
  const end = levels.length * COLUMN;
  const [x0, y0] = points[0] ?? [0, y(0)];
  const n = (v: number) => Math.round(v * 10) / 10;
  let d = `M0 ${n(y(0) + 14)} C${n(x0 * 0.35)} ${n(y(0) + 14)} ${n(x0 * 0.3)} ${n(y0 - 8)} ${n(x0)} ${n(y0)}`;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]!;
    const [bx, by] = points[i]!;
    const mid = (ax + bx) / 2;
    d += ` C${n(mid)} ${n(ay)} ${n(mid)} ${n(by)} ${n(bx)} ${n(by)}`;
  }
  const last = points[points.length - 1]?.[1] ?? y(0);
  d += ` S${n(end - 10)} ${n(last)} ${end} ${n(last)}`;
  return closed ? `${d} V${HEIGHT} H0 Z` : d;
}
