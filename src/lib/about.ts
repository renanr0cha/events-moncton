import type { Lang } from "./i18n.ts";

interface About {
  title: string;
  intro: string;
  sources: { title: string; text: string[]; caption: string; source: string; method: string; events: string; checked: string; never: string; failed: string; after: string };
  sections: { id: string; title: string; text: string[]; mail?: string }[];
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
      caption: "Calendars read on the last run",
      source: "Source",
      method: "How it is read",
      events: "Events",
      checked: "Last read",
      never: "Not yet",
      failed: "Last try failed",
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
        text: ["Wrong time, wrong place, cancelled show? Write to us with the address of the event page. If the official page is wrong too, let the organizer know first, and the fix will reach this site the next day."],
        mail: "Mistake on Events Moncton",
      },
      {
        id: "organizers",
        title: "For organizers",
        text: [
          "To add your calendar, send us its address. An iCalendar feed or schema.org Event data on your pages works best, and helps search engines too.",
          "To have an event or your whole calendar taken off this site, write from an address we can link to the organization. No reason needed.",
        ],
        mail: "Events Moncton: my organization",
      },
      {
        id: "privacy",
        title: "Your privacy",
        text: [
          "This site sets no cookies and has no trackers, ads, accounts or visitor statistics. Search and filters run in your browser and are not sent anywhere. The filters you choose are kept in the page address so that you can share it.",
          "The company that hosts the pages receives your IP address, like any web server, to deliver them. Links to other sites, such as ticket sellers and maps, follow the rules of those sites.",
        ],
      },
    ],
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
      caption: "Calendriers lus au dernier passage",
      source: "Source",
      method: "Mode de lecture",
      events: "Événements",
      checked: "Dernière lecture",
      never: "Pas encore",
      failed: "Dernier essai raté",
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
        text: ["Mauvaise heure, mauvais endroit, spectacle annulé? Écrivez-nous en donnant l’adresse de la page. Si la page officielle se trompe aussi, avisez d’abord l’organisateur : la correction arrivera ici le lendemain."],
        mail: "Erreur sur Événements Moncton",
      },
      {
        id: "organisateurs",
        title: "Vous organisez des événements?",
        text: [
          "Pour ajouter votre calendrier, envoyez-nous son adresse. Un flux iCalendar ou des données schema.org de type Event dans vos pages, c’est l’idéal, et les moteurs de recherche en profitent aussi.",
          "Pour retirer un événement ou tout votre calendrier, écrivez-nous d’une adresse que l’on peut relier à l’organisation. Aucune raison à donner.",
        ],
        mail: "Événements Moncton : mon organisation",
      },
      {
        id: "vie-privee",
        title: "Votre vie privée",
        text: [
          "Ce site ne dépose aucun témoin et n’a ni traceur, ni publicité, ni compte, ni statistiques de visite. La recherche et les filtres fonctionnent dans votre navigateur et ne sont envoyés nulle part. Les filtres choisis restent dans l’adresse de la page pour que vous puissiez la partager.",
          "Comme tout serveur Web, l’entreprise qui héberge les pages reçoit votre adresse IP pour vous les livrer. Les liens vers d’autres sites, comme les billetteries et les cartes, suivent les règles de ces sites.",
        ],
      },
    ],
  },
};
