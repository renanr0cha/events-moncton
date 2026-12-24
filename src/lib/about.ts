import type { Lang } from "./i18n.ts";

interface About {
  title: string;
  intro: string;
  sources: { title: string; text: string[]; sheet: string; caption: string; source: string; method: string; events: string; checked: string; never: string; failed: string; refused: string; quiet: (since: string) => string; after: string };
  sections: { id: string; title: string; text: string[]; contact?: string }[];
  /** `analytics` only shows when there are analytics. */
  privacy: { id: string; title: string; host: string; analytics: string; links: string };
  or: string;
}

export const about: Record<Lang, About> = {
  en: {
    title: "Where these events come from",
    intro: "Events Moncton gathers what is announced in Moncton, Dieppe and Riverview into one list, in both languages. It is free and independent.",
    sources: {
      title: "Sources",
      text: [
        "Once a day, a program reads the calendars below, puts every date in Moncton time, and joins the listings that describe the same event. Every event page names its sources and links to the most official page.",
        "The short descriptions are written from the facts: what, where, when, how much. Texts and pictures stay with the people who made them.",
      ],
      sheet: "One of the calendars is “What’s Happening in Greater Moncton”, the public sheet behind the monthly post on r/moncton. That list is its author’s own work, and every event taken from it says so and links to it. Thank you.",
      caption: "Calendars read on the last run",
      source: "Source",
      method: "How it is read",
      events: "Events",
      checked: "Last answered",
      never: "Not yet",
      failed: "Last try failed",
      refused: "Last try refused",
      quiet: (since) => `No events since ${since}`,
      after: "One event can be in several sources, so the numbers add up to more than the site shows. When a source cannot be read, its last good list stays until the next try.",
    },
    sections: [
      {
        id: "missing",
        title: "What is missing",
        text: [
          "Some calendars do not allow their content to be collected, or block automated reading. We leave those alone, so big arena shows and some city events may not be here. Check the venue’s own site as well.",
        ],
      },
      {
        id: "mistake",
        title: "Report a mistake",
        text: ["Wrong time, wrong place, cancelled show? Tell us, and add the address of the event page. If the official page is wrong too, let the organizer know first, and the fix will reach this site the next day."],
        contact: "Report a mistake",
      },
      {
        id: "organizers",
        title: "For organizers",
        text: [
          "To add your calendar, send us its address. An iCalendar feed or schema.org Event data on your pages works best, and helps search engines too.",
          "To have an event or your whole calendar taken off this site, write from an address we can link to the organization. No reason needed.",
        ],
        contact: "Contact us",
      },
      {
        id: "northedge",
        title: "Who makes this site",
        text: ["Events Moncton is made by Northedge. For anything about the site, or to talk about a project of your own, use the contact page or write to us."],
        contact: "Contact Northedge",
      },
    ],
    privacy: {
      id: "privacy",
      title: "Your privacy",
      host: "Cloudflare hosts this site and handles every request to it, which includes your IP address.",
      analytics: "To learn which pages are useful, we use Cloudflare Web Analytics, which works without cookies.",
      links: "Links to other sites, such as ticket sellers and maps, follow the rules of those sites.",
    },
    or: "or",
  },
  fr: {
    title: "D’où viennent ces événements",
    intro: "Événements Moncton réunit en une seule liste, dans les deux langues, ce qui s’annonce à Moncton, à Dieppe et à Riverview. C’est gratuit et indépendant.",
    sources: {
      title: "Sources",
      text: [
        "Une fois par jour, un programme lit les calendriers ci-dessous, met chaque date à l’heure de Moncton et regroupe les annonces qui parlent du même événement. Chaque page d’événement nomme ses sources et mène à la page la plus officielle.",
        "Les courtes descriptions sont rédigées à partir des faits : quoi, où, quand, combien. Les textes et les images restent chez les gens qui les ont faits.",
      ],
      sheet: "L’un des calendriers est « What’s Happening in Greater Moncton », la feuille publique derrière la publication mensuelle sur r/moncton. Cette liste est le travail de son auteur : chaque événement qui en vient le dit et y mène. Merci.",
      caption: "Calendriers lus au dernier passage",
      source: "Source",
      method: "Mode de lecture",
      events: "Événements",
      checked: "Dernière réponse",
      never: "Pas encore",
      failed: "Dernier essai raté",
      refused: "Dernier essai refusé",
      quiet: (since) => `Aucun événement depuis le ${since}`,
      after: "Un même événement peut figurer dans plusieurs sources : le total dépasse donc le nombre affiché sur le site. Quand une source ne répond pas, sa dernière bonne liste reste en place jusqu’à l’essai suivant.",
    },
    sections: [
      {
        id: "manque",
        title: "Ce qui manque",
        text: [
          "Certains calendriers interdisent la collecte de leur contenu ou bloquent la lecture automatique. Nous les laissons tranquilles. Il se peut donc que de gros spectacles d’aréna et des activités municipales ne soient pas ici. Jetez aussi un coup d’œil au site de la salle.",
        ],
      },
      {
        id: "erreur",
        title: "Signaler une erreur",
        text: ["Mauvaise heure, mauvais endroit, spectacle annulé? Dites-le-nous en donnant l’adresse de la page. Si la page officielle se trompe aussi, avisez d’abord l’organisateur : la correction arrivera ici le lendemain."],
        contact: "Signaler une erreur",
      },
      {
        id: "organisateurs",
        title: "Vous organisez des événements?",
        text: [
          "Pour ajouter votre calendrier, envoyez-nous son adresse. Un flux iCalendar ou des données schema.org de type Event dans vos pages, c’est l’idéal, et les moteurs de recherche en profitent aussi.",
          "Pour retirer un événement ou tout votre calendrier, écrivez-nous d’une adresse que l’on peut relier à l’organisation. Aucune raison à donner.",
        ],
        contact: "Nous écrire",
      },
      {
        id: "northedge",
        title: "Qui fait ce site",
        text: ["Événements Moncton est réalisé par Northedge. Pour toute question sur le site, ou pour parler d’un projet à vous, passez par la page de contact ou écrivez-nous."],
        contact: "Joindre Northedge",
      },
    ],
    privacy: {
      id: "vie-privee",
      title: "Votre vie privée",
      host: "Cloudflare héberge ce site et traite chaque requête, ce qui comprend votre adresse IP.",
      analytics: "Pour savoir quelles pages sont utiles, nous utilisons Cloudflare Web Analytics, qui fonctionne sans témoins.",
      links: "Les liens vers d’autres sites, comme les billetteries et les cartes, suivent les règles de ces sites.",
    },
    or: "ou",
  },
};
