import type { Municipality, Venue } from "../types.ts";
import { stripAccents } from "./text.ts";

interface KnownVenue {
  match: RegExp;
  name: string;
  nameFr?: string;
  address?: string;
  municipality: Municipality;
  /** One stage: two events at the same minute are the same event, whatever the titles say. */
  single?: boolean;
}

/** Matched in order against the venue name without accents, in lower case. */
const KNOWN: KnownVenue[] = [
  { match: /capitol.*(gallery|galerie)|(gallery|galerie).*capitol/, name: "Capitol Theatre Art Gallery", nameFr: "Galerie d’art du Théâtre Capitol", address: "811 Main Street", municipality: "moncton" },
  { match: /empress/, name: "Empress Theatre", nameFr: "Salle Empress", address: "811 Main Street", municipality: "moncton", single: true },
  { match: /capitol/, name: "Capitol Theatre", nameFr: "Théâtre Capitol", address: "811 Main Street", municipality: "moncton", single: true },
  { match: /escaouette/, name: "Théâtre l’Escaouette", address: "170 Botsford Street", municipality: "moncton", single: true },
  { match: /aberdeen/, name: "Aberdeen Cultural Centre", nameFr: "Centre culturel Aberdeen", address: "140 Botsford Street", municipality: "moncton" },
  { match: /\bcaserne\b/, name: "La Caserne", municipality: "dieppe", single: true },
  { match: /(arts? (and|et|&) culture|arts et de la culture).*dieppe|dieppe.*(arts? (and|et|&)|arts et de la) culture/, name: "Dieppe Arts and Culture Centre", nameFr: "Centre des arts et de la culture de Dieppe", address: "331 Acadie Avenue", municipality: "dieppe" },
  { match: /dieppe.*market|marche.*dieppe/, name: "Dieppe Market", nameFr: "Marché de Dieppe", address: "232 Gauvin Road", municipality: "dieppe" },
  { match: /avenir/, name: "Avenir Centre", nameFr: "Centre Avenir", address: "150 Canada Street", municipality: "moncton", single: true },
  { match: /molson canadian centre|casino (new brunswick|nouveau.?brunswick|nb)/, name: "Molson Canadian Centre", nameFr: "Centre Molson Canadian", address: "21 Casino Drive", municipality: "moncton", single: true },
  { match: /riverview arts cent/, name: "Riverview Arts Centre", nameFr: "Centre des arts de Riverview", address: "400 Whitepine Road", municipality: "riverview", single: true },
  { match: /moncton public library|bibliotheque publique de moncton/, name: "Moncton Public Library", nameFr: "Bibliothèque publique de Moncton", address: "644 Main Street", municipality: "moncton" },
  { match: /resurgo/, name: "Resurgo Place", nameFr: "Place Resurgo", address: "20 Mountain Road", municipality: "moncton" },
  { match: /tide (&|and) boar.*ballroom/, name: "Tide & Boar Ballroom", municipality: "moncton", single: true },
  { match: /magnetic hill zoo|zoo de magnetic hill/, name: "Magnetic Hill Zoo", nameFr: "Zoo de Magnetic Hill", address: "125 Magic Mountain Road", municipality: "moncton" },
];

const plainName = (name: string) => stripAccents(name).toLowerCase().replace(/[’‘]/g, "'");

export const knownVenue = (name: string) => {
  const key = plainName(name);
  return KNOWN.find((v) => v.match.test(key));
};

export function municipalityOf(text: string): Municipality | undefined {
  const t = plainName(text);
  if (/\bdieppe\b/.test(t)) return "dieppe";
  if (/\briverview\b/.test(t)) return "riverview";
  if (/\bmoncton\b/.test(t)) return "moncton";
  return undefined;
}

/** Returns null when the place is known to be outside Moncton, Dieppe and Riverview. */
export function resolveVenue(name = "", nameFr?: string, address?: string, city?: string): Venue | null {
  const known = knownVenue(name) ?? (nameFr ? knownVenue(nameFr) : undefined);
  if (known) {
    return { name: known.name, nameFr: known.nameFr, address: known.address ?? address, municipality: known.municipality };
  }
  const municipality = municipalityOf(city ?? "") ?? municipalityOf(`${address ?? ""} ${name}`);
  if (!municipality && city) return null;
  return {
    name: name.trim(),
    nameFr: nameFr && nameFr !== name ? nameFr.trim() : undefined,
    address: address?.trim() || undefined,
    municipality: municipality ?? "moncton",
  };
}

export const venueKey = (venue: Venue) => plainName(venue.name).replace(/[^a-z0-9]+/g, " ").trim();
export const isSingleStage = (venue: Venue) => knownVenue(venue.name)?.single === true;
