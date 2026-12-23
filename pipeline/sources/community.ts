import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { RawEvent, Source } from "../types.ts";
import { parseEventTable, referenceDate } from "../lib/table.ts";

export const INBOX = join(import.meta.dirname, "../../content/community");

/** A table pasted into a file by its author, or by the owner with the author's yes. */
export function parseCommunityFile(text: string, file: string, log: (m: string) => void = () => {}): RawEvent[] {
  const head = /^---\n([\s\S]*?)\n---\n/.exec(text.replace(/\r\n?/g, "\n"));
  if (!head) throw new Error(`${file}: the block with title, author, link and permission is missing`);
  const field = (name: string) => new RegExp(`^${name}:\\s*(.+)$`, "mi").exec(head[1]!)?.[1]?.trim().replace(/^["']|["']$/g, "");
  const title = field("title");
  const author = field("author");
  const link = field("link");
  if (!title || !author || !link || !/^https:\/\//.test(link)) throw new Error(`${file}: title, author and link are all needed`);
  if (field("permission")?.toLowerCase() !== "yes") throw new Error(`${file}: "permission: yes" is needed from the author`);
  const posted = new Date(field("posted") ?? Date.now());
  const { events, rows, skipped } = parseEventTable(text.slice(head[0].length), {
    reference: referenceDate(title, posted),
    permalink: link,
    author,
  });
  log(`${file}: ${events.length} of ${rows} rows read`);
  skipped.forEach((s) => log(`  could not read: ${s}`));
  if (!rows) throw new Error(`${file}: no table with a date column and an event column`);
  if (events.length < rows * 0.6) throw new Error(`${file}: only ${events.length} of ${rows} rows could be read`);
  return events;
}

export const community: Source = {
  id: "community",
  name: { en: "Community table", fr: "Tableau de la communauté" },
  homepage: "https://www.reddit.com/r/moncton/",
  method: { en: "Monthly table shared by its author", fr: "Tableau mensuel partagé par son auteur" },
  gate: { type: "open" },
  storage: "repo",
  priority: 40,
  mayBeEmpty: "always",
  async fetch({ log }) {
    const files = (await readdir(INBOX).catch(() => [])).filter((f) => f.endsWith(".md") && f !== "README.md");
    const events: RawEvent[] = [];
    for (const file of files) events.push(...parseCommunityFile(await readFile(join(INBOX, file), "utf8"), file, log));
    return events;
  },
};
