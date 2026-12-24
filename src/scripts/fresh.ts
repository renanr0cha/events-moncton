/**
 * Says so when a page is out of date. The daily update can stop without anybody being told, and
 * then this is the one place that still notices.
 */
import { instantToLocalIso } from "../../pipeline/lib/time.ts";

const STALE_DAYS = 3;

const stale = document.querySelector<HTMLElement>("[data-updated]");
if (stale && Date.now() - Date.parse(stale.dataset.updated!) > STALE_DAYS * 86400000) stale.hidden = false;

const over = document.querySelector<HTMLElement>("[data-over]");
if (over && instantToLocalIso(new Date()).slice(0, 10) > over.dataset.over!) over.hidden = false;
