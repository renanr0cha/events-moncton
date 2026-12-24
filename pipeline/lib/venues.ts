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
  { match: /tide (&|and) boar/, name: "Tide & Boar", municipality: "moncton" },
  { match: /o'?creek brewing/, name: "O’Creek Brewing Company", address: "175 Barker Street", municipality: "moncton" },
  { match: /tire shack/, name: "Tire Shack Brewing Company", municipality: "moncton" },
  { match: /holy whale/, name: "Holy Whale Beer Hall and Garden", address: "391 Coverdale Road", municipality: "riverview" },
  { match: /riverview lions/, name: "Riverview Lions Community Centre", address: "701 Coverdale Road", municipality: "riverview" },
  { match: /legion.*branch 6\b/, name: "Royal Canadian Legion Branch 6", nameFr: "Légion royale canadienne, filiale 6", address: "100 War Veterans Avenue", municipality: "moncton" },
  { match: /xeroz/, name: "Xeroz Arcade/Bar", address: "234 St. George Street", municipality: "moncton" },
  { match: /comic hunter/, name: "The Comic Hunter", address: "321 St. George Street", municipality: "moncton" },
  { match: /chris rock tavern/, name: "Chris Rock Tavern", address: "48 Albert Street", municipality: "moncton" },
  { match: /hub city pub/, name: "Hub City Pub", municipality: "moncton" },
  { match: /moncton coliseum|colisee de moncton/, name: "Moncton Coliseum", nameFr: "Colisée de Moncton", municipality: "moncton" },
  { match: /magnetic hill zoo|zoo de magnetic hill/, name: "Magnetic Hill Zoo", nameFr: "Zoo de Magnetic Hill", address: "125 Magic Mountain Road", municipality: "moncton" },
];

/** Halls and towns near the three this site is about. "Shediac Road" is a street in Moncton. */
const OUTSIDE = /\b(memramcook|monument.lefebvre|shediac(?! r)|cap.pele|sackville|bouctouche|hillsborough|salisbury(?! r))\b/;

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
  if (!municipality && (city || OUTSIDE.test(plainName(name)))) return null;
  return {
    name: name.trim(),
    nameFr: nameFr && nameFr !== name ? nameFr.trim() : undefined,
    address: address?.trim() || undefined,
    municipality: municipality ?? "moncton",
  };
}

export const venueKey = (venue: Venue) => plainName(venue.name).replace(/[^a-z0-9]+/g, " ").trim();
export const isSingleStage = (venue: Venue) => knownVenue(venue.name)?.single === true;
