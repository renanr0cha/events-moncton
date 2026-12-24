/**
 * Works on the list that is already in the page: filters it, redraws the tide, and corrects what
 * changed since the page was built (what is over, which day is today).
 */
import { addDays, instantToLocalIso } from "../../pipeline/lib/time.ts";
import { stripAccents } from "../../pipeline/lib/text.ts";
import { level, LEVELS, tidePath } from "../lib/tide.ts";

const list = document.querySelector<HTMLElement>("[data-days]");
if (list) start(list);

function start(list: HTMLElement) {
  const form = document.querySelector<HTMLFormElement>("[data-filters]");
  const tide = document.querySelector<HTMLElement>("[data-tide]");
  const intro = document.querySelector<HTMLElement>("[data-intro]");
  const still = list.querySelector<HTMLElement>("[data-still]")!;
  const empty = list.querySelector<HTMLElement>("[data-empty]")!;
  const days = [...list.querySelectorAll<HTMLElement>("[data-date]")];
  const local = instantToLocalIso(new Date());
  const today = local.slice(0, 10);

  freshen();
  const rows = [...list.querySelectorAll<HTMLElement>(".row")].map((el) => ({
    el,
    text: stripAccents(`${el.querySelector(".row-main")?.textContent} ${el.dataset.other ?? ""}`).toLowerCase(),
  }));

  if (form) {
    restore(form);
    form.addEventListener("input", () => apply(true));
    form.addEventListener("reset", () => setTimeout(() => apply(true)));
    form.addEventListener("submit", (e) => e.preventDefault());
    const more = form.querySelector<HTMLButtonElement>("[data-more]")!;
    more.addEventListener("click", () => more.setAttribute("aria-expanded", String(more.getAttribute("aria-expanded") !== "true")));
    addEventListener("popstate", () => {
      restore(form);
      apply(false);
    });
  }
  apply(false);

  /** Brings a page that was built yesterday, or left open overnight, to the present. */
  function freshen() {
    const tomorrow = addDays(today, 1);
    for (const row of list.querySelectorAll<HTMLElement>(".row")) {
      const { start, end } = row.dataset as { start: string; end?: string };
      const last = end ?? start;
      const over = last.length === 10 ? last < today : Date.parse(last) + (end ? 0 : 3 * 3600000) < Date.now();
      if (over) row.remove();
      else if (start.slice(0, 10) < today && !still.contains(row)) still.querySelector("ul")!.append(row);
    }
    for (const day of days) {
      const date = day.dataset.date!;
      const near = day.querySelector("[data-near]")!;
      near.textContent = date === today ? list.dataset.today! : date === tomorrow ? list.dataset.tomorrow! : "";
      if (date < today || !day.querySelector(".row")) day.remove();
    }
    // Today and this weekend carry the next days along, with the text that goes above each.
    if (intro) {
      const spans = JSON.parse(intro.dataset.intro!) as { from: string; to: string; text: string }[];
      const current = spans.find((span) => today <= span.to);
      if (current) intro.textContent = current.text;
      for (const day of days) day.hidden = !current || day.dataset.date! < current.from || day.dataset.date! > current.to;
    }
    for (const day of tide?.querySelectorAll<HTMLElement>(".tide-day") ?? []) day.classList.toggle("now", day.dataset.date === today);
  }

  function restore(form: HTMLFormElement) {
    const params = new URLSearchParams(location.search);
    for (const field of form.elements) {
      if (field instanceof HTMLInputElement && field.type === "checkbox") field.checked = params.has(field.name);
      else if ((field instanceof HTMLInputElement || field instanceof HTMLSelectElement) && field.name) field.value = params.get(field.name) ?? "";
    }
    if (["kind", "place", "from", "free", "family"].some((k) => params.has(k))) form.querySelector("[data-more]")!.setAttribute("aria-expanded", "true");
  }

  function apply(byHand: boolean) {
    if (form) {
      const data = new FormData(form);
      const get = (name: string) => String(data.get(name) ?? "").trim();
      const words = stripAccents(get("q")).toLowerCase().split(/\s+/).filter(Boolean);
      const [kind, place, from] = [get("kind"), get("place"), get("from")];
      const found = new Set<string>();
      for (const { el, text } of rows) {
        const d = el.dataset;
        const show =
          (!kind || d.kind === kind) &&
          (!place || d.place === place) &&
          (!from || (d.end ?? d.start!).slice(0, 10) >= from) &&
          (!data.has("free") || d.free !== undefined) &&
          (!data.has("family") || d.family !== undefined) &&
          words.every((w) => text.includes(w));
        el.hidden = !show;
        if (show && el.isConnected) found.add(d.id!);
      }
      for (const day of days) day.hidden = !day.querySelector(".row:not([hidden])");
      form.querySelector("[data-count]")!.textContent = `${found.size} ${word(found.size, form.dataset)}`;
      const used = [...data].filter(([, v]) => v);
      form.querySelector<HTMLElement>("[data-clear]")!.hidden = !used.length;
      if (byHand) {
        const query = new URLSearchParams(used.map(([k, v]) => [k, String(v)])).toString();
        history.replaceState(null, "", query ? `?${query}` : location.pathname);
      }
    }
    still.hidden = !still.querySelector(".row:not([hidden])");
    empty.hidden = [...days, still].some((d) => d.isConnected && !d.hidden);
    if (tide) redraw(tide);
  }

  function redraw(tide: HTMLElement) {
    const columns = [...tide.querySelectorAll<HTMLElement>(".tide-day")];
    const counts = columns.map((c) => list.querySelectorAll(`#d-${c.dataset.date}:not([hidden]) .row:not([hidden])`).length);
    const most = Math.max(...counts);
    const levels = counts.map((c) => level(c, most));
    columns.forEach((column, i) => {
      const link = column.querySelector("a")!;
      for (let l = 0; l <= LEVELS; l++) column.classList.toggle(`lv-${l}`, l === levels[i]);
      if (counts[i]) link.href = `#d-${column.dataset.date}`;
      else link.removeAttribute("href");
      link.querySelector(".tide-count")!.textContent = counts[i] ? String(counts[i]) : "";
      link.querySelector("[data-word]")!.textContent = counts[i] ? word(counts[i]!, tide.dataset) : tide.dataset.none!;
    });
    for (const path of tide.querySelectorAll("path")) path.setAttribute("d", tidePath(levels, !path.classList.contains("tide-foam")));
  }

  function word(n: number, words: DOMStringMap) {
    const one = document.documentElement.lang.startsWith("fr") ? n < 2 : n === 1;
    return (one ? words.one : words.many)!;
  }
}
