import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { mergeSources } from "./lib/merge.ts";
import { SOURCES } from "./sources/index.ts";
import type { EventRecord, Source, SourceFile, StatusFile } from "./types.ts";

export const ROOT = join(import.meta.dirname, "..");

export interface Paths {
  repo: string;
  cache: string;
  status: string;
  /** Two files, for the same reason as the sources: one may go into git and one may not. */
  archive: Record<Source["storage"], string>;
}

export const pathsIn = (root: string): Paths => ({
  repo: join(root, "data/sources"),
  cache: join(root, ".cache/sources"),
  status: join(root, "data/status.json"),
  archive: { repo: join(root, "data/archive.json"), cache: join(root, ".cache/sources/archive.json") },
});

export const PATHS = pathsIn(ROOT);

export const fileFor = (source: Pick<Source, "id" | "storage">, paths = PATHS) => join(paths[source.storage], `${source.id}.json`);

export async function readJson<T>(path: string): Promise<T | undefined> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as T;
  } catch {
    return undefined;
  }
}

/** Written to a side file first, so a crash cannot leave half a file in place of good data. */
export async function writeJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const side = `${path}.tmp`;
  await writeFile(side, `${JSON.stringify(value, null, 1)}\n`);
  await rename(side, path);
}

export const removeFile = (path: string) => rm(path, { force: true });

/** What the site shows: the last good result of every source, joined, without what is over. */
export async function loadEvents(now: Date, paths = PATHS): Promise<EventRecord[]> {
  const lists = await Promise.all(
    SOURCES.map(async (source) => ({
      priority: source.priority,
      aggregator: source.aggregator,
      events: (await readJson<SourceFile>(fileFor(source, paths)))?.events ?? [],
    })),
  );
  return mergeSources(lists, now);
}

export const loadStatus = (paths = PATHS) => readJson<StatusFile>(paths.status);
