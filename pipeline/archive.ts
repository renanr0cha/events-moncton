import type { Archive, ArchiveEntry, EventRecord, FetchContext, Source } from "./types.ts";
import { hash } from "./lib/text.ts";
import { dateOf, daysBetween, today } from "./lib/time.ts";
import { skipReason } from "./run.ts";
import { readJson, writeJson, type Paths } from "./store.ts";

/** How long the page of an event stays up after its last day. */
export const KEEP_DAYS = 180;

export const archiveKey = (event: Pick<EventRecord, "id">) => event.id.slice(-6);
export const lastDay = (event: EventRecord) => event.occurrences.map((o) => dateOf(o.end ?? o.start)).reduce((a, b) => (a > b ? a : b));

const byKey = (archive: Archive): Archive => Object.fromEntries(Object.entries(archive).sort(([a], [b]) => a.localeCompare(b)));

export async function loadArchive(paths: Paths): Promise<Archive> {
  return { ...(await readJson<Archive>(paths.archive.repo)), ...(await readJson<Archive>(paths.archive.cache)) };
}

/**
 * Notes the day on which each event last changed, for the sitemap, and keeps the ones that are over.
 * An event that leaves its calendar before its day was taken down by its organizer, so it goes.
 */
export async function updateArchive(
  live: EventRecord[],
  { now, env, sources }: Pick<FetchContext, "now" | "env"> & { sources: Source[] },
  paths: Paths,
): Promise<Archive> {
  const day = today(now);
  const before = await loadArchive(paths);
  const files: Record<Source["storage"], Archive> = { repo: {}, cache: {} };
  const find = (id: string) => sources.find((s) => s.id === id);

  for (const event of live) {
    const key = archiveKey(event);
    const mark = hash(JSON.stringify(event));
    const used = event.sources.map((s) => find(s.id));
    const entry: ArchiveEntry = { hash: mark, changed: before[key]?.hash === mark ? before[key].changed : day };
    // Services with a key have terms on how long their data may be kept.
    if (used.every((s) => s && s.gate.type !== "key")) entry.event = event;
    files[used.every((s) => s?.storage === "repo") ? "repo" : "cache"][key] = entry;
  }
  for (const [key, entry] of Object.entries(before)) {
    if (!entry.event || files.repo[key] || files.cache[key]) continue;
    const age = daysBetween(lastDay(entry.event), day);
    const used = entry.event.sources.map((s) => find(s.id));
    // A source that was removed or switched off takes its past events with it.
    if (age < 1 || age > KEEP_DAYS || !used.every((s) => s && !skipReason(s, env))) continue;
    files[used.every((s) => s!.storage === "repo") ? "repo" : "cache"][key] = entry;
  }
  await writeJson(paths.archive.repo, byKey(files.repo));
  await writeJson(paths.archive.cache, byKey(files.cache));
  return { ...files.repo, ...files.cache };
}

/** Events that are over and still have a page, latest first. */
export function pastEvents(archive: Archive, live: EventRecord[], now: Date): EventRecord[] {
  const day = today(now);
  const current = new Set(live.map(archiveKey));
  return Object.entries(archive)
    .flatMap(([key, { event }]) => (event && !current.has(key) && lastDay(event) < day && daysBetween(lastDay(event), day) <= KEEP_DAYS ? event : []))
    .sort((a, b) => lastDay(b).localeCompare(lastDay(a)) || a.title.localeCompare(b.title));
}
