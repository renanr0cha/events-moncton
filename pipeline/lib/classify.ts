import type { Category, Lang, Price } from "../types.ts";
import { stripAccents } from "./text.ts";

/** On equal scores the earlier rule wins, so the specific words come before the general ones. */
const RULES: [Category, RegExp][] = [
  ["comedy", /\b(comedy|comedie club|comic|comedians?|stand.?up|humou?r|humoristes?|laughs?|improv|hubcap|rires?|drole)\b/g],
  ["sports", /\b(hockey|wildcats|basketball|soccer|football|baseball|rugby|wrestling|lutte|skating|patin(age)?|on ice|sur glace|pickleball|badminton|volleyball|curling|swim|natation|marathon|globetrotters|sports?|monster (jam|truck)|fitness|yoga|tai chi)\b/g],
  ["market", /\b(market|marche|craft fair|bazaar|vendors?|flea|aire de restauration|food court|foire artisanale)\b/g],
  ["music", /\b(music|musique|musical guests?|concert|band|orchestra|orchestre|symphon\w*|quartet|quatuor|choir|chorale|jazz|blues|rock|metal|punk|folk|country|hip.?hop|rap|dj|karaoke|tribute|hommage|unplugged|sing.?along|recital|opera|requiem|albums?|chansons?|songs?|singers?|songwriter|chanteu(r|se)|musiciens?|musicians?|vocals?|guitar\w*|piano|pianiste|drummers|taiko|candlelight|kpop|k-pop|open mic|fiddle|celtic)\b/g],
  ["stage", /\b(theatre|theater|theatrical|piece de theatre|musical|broadway|ballet|dance|danse|cirque|circus|drag|burlesque|magic(ian)?|magie|magicien|puppets?|marionnettes?|comedien(ne)?s?)\b/g],
  ["learning", /\b(workshops?|ateliers?|class(es)?|cours|course|lecture|conference|talks?|causerie|info(rmation)? session|training|formation|tutorial|homework|tech help|computer|learn|language|conversation|stem|coding|resume|storm-?tech|makerspace|3d print\w*|seminar|job seekers|employment|planning|advis(or|ing)|legal)\b/g],
  ["arts", /\b(art|arts|artist|exhibit\w*|exposition|vernissage|gallery|galerie|museum|musee|films?|movies?|cinema|cine-club|screening|projection|books?|livres?|author|auteure?|poetry|poesie|reading|lecture publique|story ?times?|stories|heure du conte|contes?|crafts?|craft\w*|knit\w*|paint\w*|peinture|drawing|dessin|photo\w*|writing|writers?|creativ\w*|sewing|crochet|origami|colou?ring|makery|zine|watercolou?r|charms|magnets|diy)\b/g],
  ["festival", /\b(festivals?|fest|fete|fetes|carnival|carnaval|parade|defile|gala|new year'?s?|nouvel an|celebrations?|fireworks|feux d'artifice|canada day|heritage day|jour du patrimoine)\b/g],
];

const fold = (text: string) => stripAccents(text).toLowerCase().replace(/[’‘]/g, "'");

/** A word in the title counts for four in the description. */
export function categorize(title: string, hints = "", fallback: Category = "community"): Category {
  const t = fold(title);
  const h = fold(hints);
  let best = fallback;
  let top = 0;
  for (const [category, words] of RULES) {
    const score = (t.match(words)?.length ?? 0) * 4 + (h.match(words)?.length ?? 0);
    if (score > top) [best, top] = [category, score];
  }
  return best;
}

const FAMILY = /\b(famil(y|ies|le|les|iale?|iaux)|kids?|child(ren)?('s)?|enfants?|jeunesse|toddlers?|bab(y|ies)|bebes?|tout-petits|story ?times?|heure du conte|all ages|tous ages|pour tous|puppets?|marionnettes?|santa|pere noel|lego|disney|teens?|tweens?|ados)\b/;
const ADULTS = /\b(19\+|18\+|adults? only|adultes seulement|boozy|burlesque|drunk)\b/;

export const isFamily = (text: string) => FAMILY.test(fold(text)) && !ADULTS.test(fold(text));

/** Reads "Free 🥳", "$26", "$81-$194", "26,50 $ à 40 $", "By donation". Undefined when unknown. */
export function parsePrice(text: string | undefined): Price | undefined {
  if (!text) return undefined;
  const t = fold(text).replace(/\u00a0/g, " ");
  const amounts = [...t.matchAll(/\$\s?(\d{1,4}(?:[.,]\d{2})?)|(\d{1,4}(?:[.,]\d{2})?)\s?\$/g)]
    .map((m) => Number((m[1] ?? m[2])!.replace(",", ".")))
    .filter((n) => Number.isFinite(n));
  const saysFree = /\b(free|gratuit(e|s|es)?|no charge|sans frais|entree libre)\b/.test(t);
  if (!amounts.length) return saysFree ? { free: true } : undefined;
  const min = saysFree ? 0 : Math.min(...amounts);
  const max = Math.max(...amounts);
  if (max === 0) return { free: true };
  return max > min ? { free: false, min, max } : { free: false, min };
}

/** Reads tags such as "(EN)", "[FR]", "(EN/FR)" and phrases such as "Presented in English". */
export function languagesIn(text: string): Lang[] | undefined {
  const tag = /[([]\s*(en|fr|bil)\s*(?:[/&,+-]\s*(en|fr)\s*)?[)\]]/i.exec(text);
  if (tag) {
    if (tag[2] || /bil/i.test(tag[1]!)) return ["en", "fr"];
    return [tag[1]!.toLowerCase() as Lang];
  }
  const t = fold(text);
  if (/\bbilingu(al|e)\b/.test(t)) return ["en", "fr"];
  const en = /\b(in english|en anglais|english only)\b/.test(t);
  const fr = /\b(in french|en francais|french only)\b/.test(t);
  if (en && fr) return ["en", "fr"];
  if (en) return ["en"];
  if (fr) return ["fr"];
  return undefined;
}

export function agesIn(text: string): string | undefined {
  const t = fold(text);
  const range = /\bages?\s*:?\s*(?:between\s*)?(\d{1,2})\s*(?:-|–|to|and|a)\s*(\d{1,2})\b/.exec(t) ?? /\b(\d{1,2})\s*(?:-|–|to|a)\s*(\d{1,2})\s*(?:years?|yrs?|ans)\b/.exec(t);
  if (range && Number(range[1]) < Number(range[2])) return `${range[1]}–${range[2]}`;
  const from = /\bages?\s*:?\s*(\d{1,2})\s*(?:\+|and (?:up|over|older))/.exec(t) ?? /\b(\d{1,2})\s*\+/.exec(t) ?? /\b(\d{1,2}) ans et plus\b/.exec(t);
  return from ? `${from[1]}+` : undefined;
}

export function registrationIn(text: string): "required" | "none" | undefined {
  const t = fold(text);
  if (/\b(no registration|registration (is )?not (required|necessary|needed)|drop.?in|sans inscription|aucune inscription)\b/.test(t)) return "none";
  if (/\b(registration (is )?(required|necessary|needed)|must register|please register|to register|inscription (obligatoire|requise))\b/.test(t)) return "required";
  return undefined;
}
