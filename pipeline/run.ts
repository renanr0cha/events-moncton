import type { FetchContext, Source, SourceFile, SourceStatus, StatusFile } from "./types.ts";
import { isRefusal } from "./lib/http.ts";
import { cleanOccurrences, finish } from "./lib/normalize.ts";
import { daysBetween, today } from "./lib/time.ts";
import { fileFor, readJson, removeFile, writeJson, type Paths } from "./store.ts";

/** Below this many events, an empty answer from a source is believable. */
const SUSPICIOUS_FROM = 5;
/**
 * An answer without events can be true for a while, and so can a refusal: some sites turn away the
 * servers this runs on. After this many days somebody should look.
 */
export const QUIET_DAYS = 14;

/** Red for the job: a person has to look at it. */
export const needsAttention = (status: Pick<SourceStatus, "state">) => status.state === "failed" || status.state === "quiet";

export function skipReason(source: Source, env: FetchContext["env"]): string | undefined {
  const { gate } = source;
  if (gate.type === "key") {
    const missing = gate.env.filter((name) => !env[name]);
    return missing.length ? `Needs ${missing.join(", ")}` : undefined;
  }
  if (gate.type === "permission") {
    return env[gate.env] === "granted" ? undefined : "Waiting for permission from the publisher";
  }
  if (gate.type === "switch") {
    return /^\s*(off|no|false|0)\s*$/i.test(env[gate.env] ?? "") ? `Switched off with ${gate.env}` : undefined;
  }
  return undefined;
}

/**
 * What to say when a source could not be read. A refusal can wait while the last good list is recent.
 * Anything else means that the source changed or broke, and so does a refusal where there was an
 * agreement: a key that no longer works, or an owner who closed the door.
 */
function trouble(source: Source, error: unknown, lastSuccess: string | undefined, now: Date): Pick<SourceStatus, "state" | "reason"> {
  const message = (error instanceof Error ? error.message : String(error)).slice(0, 200);
  if (source.gate.type !== "open" || !lastSuccess || !isRefusal(error)) return { state: "failed", reason: message };
  const read = today(new Date(lastSuccess));
  const days = daysBetween(read, today(now));
  const limit = source.quietDays ?? QUIET_DAYS;
  if (days >= limit) return { state: "failed", reason: `${message}. Not read for ${days} days` };
  return { state: "refused", reason: `${message}. Last read on ${read}, and that list is kept. Red after ${limit} days` };
}

/**
 * Runs every source on its own. A failure is recorded and the last good result stays where it is.
 * Only a complete, believable answer replaces it. `all` is every source there is, when `sources`
 * is only some of them.
 */
export async function refresh(sources: Source[], ctx: FetchContext, paths: Paths, all = sources): Promise<StatusFile> {
  const previous = await readJson<StatusFile>(paths.status);
  const attempt = ctx.now.toISOString();

  const statuses = await Promise.all(
    sources.map(async (source): Promise<SourceStatus> => {
      const path = fileFor(source, paths);
      const before = await readJson<SourceFile>(path);
      const upcoming = (file?: SourceFile) => (file?.events ?? []).filter((e) => cleanOccurrences(e.occurrences, ctx.now).length).length;
      const known = previous?.sources.find((s) => s.id === source.id);
      const lastSuccess = before?.fetchedAt ?? known?.lastSuccess;

      const skipped = skipReason(source, ctx.env);
      if (skipped) {
        // Access that was taken back must not leave old content on the site.
        await removeFile(path);
        return { id: source.id, state: "skipped", reason: skipped, events: 0, lastAttempt: attempt };
      }
      try {
        const raws = await source.fetch({ ...ctx, log: (m) => ctx.log(`${source.id}: ${m}`) });
        const events = finish(source, raws, ctx.now);
        if (!events.length && source.mayBeEmpty !== "always" && upcoming(before) >= SUSPICIOUS_FROM) {
          throw new Error(`Found nothing, but ${upcoming(before)} events were expected`);
        }
        if (!events.length && !source.mayBeEmpty) throw new Error("Found no events");
        await writeJson(path, { source: source.id, fetchedAt: attempt, events } satisfies SourceFile);
        const answer = { id: source.id, events: events.length, lastAttempt: attempt, lastSuccess: attempt };
        if (events.length || source.mayBeEmpty === "always") return { ...answer, state: "ok" };
        const emptySince = known?.emptySince ?? attempt;
        const days = daysBetween(today(new Date(emptySince)), today(ctx.now));
        if (days < (source.quietDays ?? QUIET_DAYS)) return { ...answer, state: "ok", emptySince };
        return { ...answer, state: "quiet", reason: `Answers, but has had no events for ${days} days`, emptySince };
      } catch (error) {
        return { id: source.id, ...trouble(source, error, lastSuccess, ctx.now), events: upcoming(before), lastAttempt: attempt, lastSuccess, emptySince: known?.emptySince };
      }
    }),
  );

  // After a partial run the other sources keep the status they had, and "last updated" does not move.
  const known = [...statuses, ...(previous?.sources ?? []).filter((s) => !statuses.some((x) => x.id === s.id))];
  const status: StatusFile = {
    generatedAt: (sources.length < all.length && previous?.generatedAt) || attempt,
    sources: all.flatMap((source) => known.find((s) => s.id === source.id) ?? []),
  };
  await writeJson(paths.status, status);
  return status;
}
