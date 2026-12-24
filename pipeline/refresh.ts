/**
 * npm run refresh [-- source-id ...]
 * Exit code 0: all sources answered, were skipped, or refused us not long ago. 1: at least one failed
 * (its last good data is kept), or has refused us or answered without any event for too long.
 */
import { appendFile } from "node:fs/promises";
import { updateArchive } from "./archive.ts";
import { createHttp } from "./lib/http.ts";
import { needsAttention, refresh } from "./run.ts";
import { SOURCES } from "./sources/index.ts";
import { loadEvents, PATHS } from "./store.ts";

const only = process.argv.slice(2);
const unknown = only.filter((id) => !SOURCES.some((s) => s.id === id));
if (unknown.length) {
  console.error(`Unknown source: ${unknown.join(", ")}. Choose from: ${SOURCES.map((s) => s.id).join(", ")}`);
  process.exit(2);
}

const now = new Date();
const sources = only.length ? SOURCES.filter((s) => only.includes(s.id)) : SOURCES;
const status = await refresh(
  sources,
  { now, http: createHttp(), env: process.env, log: (m) => console.log(`  ${m}`) },
  PATHS,
  SOURCES,
);
const events = await loadEvents(now);
await updateArchive(events, { now, env: process.env, sources: SOURCES }, PATHS);

const lines = status.sources.map((s) => `| ${s.id} | ${s.state} | ${s.events} | ${s.reason ?? ""} |`);
const report = [`${events.length} events after joining duplicates`, "", "| Source | State | Events | Note |", "| --- | --- | --- | --- |", ...lines].join("\n");
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);

process.exitCode = status.sources.some((s) => needsAttention(s) && sources.some((source) => source.id === s.id)) ? 1 : 0;
