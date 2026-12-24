import type { Source } from "../types.ts";
import { artsdata } from "./artsdata.ts";
import { capitol } from "./capitol.ts";
import { cityOfDieppe } from "./city-of-dieppe.ts";
import { cityOfMoncton } from "./city-of-moncton.ts";
import { community } from "./community.ts";
import { communitySheet } from "./community-sheet.ts";
import { dieppeMarket } from "./dieppe-market.ts";
import { downtown } from "./downtown.ts";
import { library } from "./library.ts";
import { reddit } from "./reddit.ts";
import { riverviewArts } from "./riverview-arts.ts";
import { ticketmaster } from "./ticketmaster.ts";

export const SOURCES: Source[] = [
  capitol,
  riverviewArts,
  library,
  dieppeMarket,
  cityOfDieppe,
  downtown,
  artsdata,
  communitySheet,
  community,
  ticketmaster,
  reddit,
  cityOfMoncton,
];

export const sourceById = new Map(SOURCES.map((s) => [s.id, s]));
