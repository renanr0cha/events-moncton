import type { Category, Lang, Municipality, Registration, EventStatus } from "../../pipeline/types.ts";

export type { Lang };
export const LANGS: Lang[] = ["en", "fr"];
export const LOCALE: Record<Lang, string> = { en: "en-CA", fr: "fr-CA" };

interface Strings {
  siteName: string;
  /** For search engines and link previews. */
  tagline: string;
  lead: string;
  heading: string;
  otherLanguage: string;
  skip: string;
  nav: { label: string; all: string; today: string; weekend: string; month: string; subscribe: string; about: string };
  tide: { label: string; monthLabel: string; one: string; many: string; none: string; word: (n: number) => string };
  filters: {
    label: string; search: string; searchHint: string; kind: string; anyKind: string; place: string; anyPlace: string; from: string;
    one: string; many: string; free: string; family: string; more: string; clear: string; count: (n: number) => string; none: string; noneHelp: string;
  };
  views: {
    today: { title: string; intro: (date: string) => string; empty: string };
    weekend: { title: string; intro: (from: string, to: string) => string; empty: string };
    month: { title: (month: string) => string; intro: string; empty: string };
    free: { title: string; intro: string };
    family: { title: string; intro: string };
    ongoing: string;
    kindIntro: string;
    emptyKind: string;
    all: string;
    otherMonths: string;
    browse: string;
    feed: string;
  };
  /** Page titles are what people type in a search box, and the text under them is what a result shows. */
  seo: {
    home: string; homeText: (n: number) => string; todayText: (date: string, n: number) => string; weekendText: (from: string, to: string, n: number) => string;
    monthText: (month: string, n: number) => string; topicText: (title: string, n: number) => string; event: (title: string, date: string, place: string) => string; image: string;
  };
  relative: { today: string; tomorrow: string };
  category: Record<Category, string>;
  categoryTitle: Record<Category, string>;
  city: Record<Municipality, string>;
  event: {
    when: string; where: string; price: string; language: string; ages: string; registration: string; kind: string; until: (d: string) => string;
    ongoing: (from: string, to: string) => string; allDates: string; moreDates: (n: number) => string; free: string; from: (p: string) => string; range: (a: string, b: string) => string; to: string;
    languages: (list: Lang[]) => string; tickets: string; registrationText: Record<Registration, string>; status: Record<EventStatus, string>; statusHelp: string; noTime: string; timeUnknown: string;
    placeUnknown: (city: string) => string; official: (host: string) => string; addToCalendar: string; googleCalendar: string; map: string; sourcesTitle: string; sourcesIntro: string; postedBy: (who: string) => string; report: string; passed: string; passedHelp: string; check: string; back: string;
  };
  subscribe: { title: string; intro: string; how: string; steps: string[]; feedsTitle: string; everything: string; copy: string; copied: string; open: string; note: string };
  footer: { months: string; updated: string; notOfficial: string; contact: string; report: string; madeBy: string; code: string; browse: string; site: string; stale: (date: string) => string };
  notFound: { title: string; text: string; link: string };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
// In French, zero is singular.
const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n < 2 ? un : plusieurs}`;

export const t: Record<Lang, Strings> = {
  en: {
    siteName: "Events Moncton",
    tagline: "Everything on in Moncton, Dieppe and Riverview, gathered every day from the people who run it.",
    lead: "Gathered every day from local calendars. The higher the tide, the more there is to do that day.",
    heading: "What’s on in Moncton, Dieppe and Riverview",
    otherLanguage: "Français",
    skip: "Skip to the events",
    nav: { label: "Main", all: "All events", today: "Today", weekend: "This weekend", month: "This month", subscribe: "Subscribe", about: "About" },
    tide: {
      label: "Next three weeks",
      monthLabel: "Days of the month",
      one: "event",
      many: "events",
      none: "nothing listed",
      word: (n) => (n === 1 ? "event" : "events"),
    },
    filters: {
      label: "Find an event", search: "Search", searchHint: "Band, show, venue…", kind: "Kind", anyKind: "Any kind", place: "Where", anyPlace: "Anywhere", from: "From",
      one: "event", many: "events",
      free: "Free", family: "For families", more: "Filters", clear: "Clear filters", count: (n) => plural(n, "event", "events"), none: "Nothing matches these filters.", noneHelp: "Try fewer filters, or another word.",
    },
    views: {
      today: { title: "Things to do in Moncton today", intro: (d) => d, empty: "Nothing listed for the rest of today." },
      weekend: { title: "Things to do in Moncton this weekend", intro: (a, b) => `From Friday evening, ${a}, to Sunday, ${b}`, empty: "Nothing listed for this weekend yet." },
      month: { title: (m) => `Events in Moncton in ${m}`, intro: "Moncton, Dieppe and Riverview", empty: "Nothing listed for this month yet." },
      free: { title: "Free things to do in Moncton", intro: "Events that their organizers list as free." },
      family: { title: "Things to do with kids in Moncton", intro: "For children, teens and the adults who come along." },
      ongoing: "On for a while",
      kindIntro: "Moncton, Dieppe and Riverview",
      emptyKind: "Nothing of this kind is listed right now.",
      all: "See all events",
      otherMonths: "Other months",
      browse: "Browse",
      feed: "Get these in my calendar",
    },
    seo: {
      home: "Events in Moncton: things to do in Moncton, Dieppe and Riverview",
      homeText: (n) => `${plural(n, "upcoming event", "upcoming events")} in Greater Moncton: concerts, theatre, comedy, markets, family activities and free things to do. Updated every day.`,
      todayText: (d, n) => `What’s on in Moncton, Dieppe and Riverview on ${d}${n ? `: ${plural(n, "event", "events")} with times, places and prices` : ""}. Updated every day.`,
      weekendText: (a, b, n) => `What’s on in Moncton, Dieppe and Riverview from Friday evening, ${a}, to Sunday, ${b}${n ? `: ${plural(n, "event", "events")} with times, places and prices` : ""}.`,
      monthText: (m, n) => `${n ? plural(n, "event", "events") : "What’s on"} in Moncton, Dieppe and Riverview in ${m}: concerts, shows, markets, family activities and more, with times, places and prices.`,
      topicText: (x, n) => `${x}, Dieppe and Riverview. ${n ? `${plural(n, "event", "events")} coming up, with` : "With"} dates, times, places and prices. Updated every day.`,
      event: (x, d, p) => `${x} | ${d}, ${p}`,
      image: "Events Moncton: what’s on in Moncton, Dieppe and Riverview",
    },
    relative: { today: "Today", tomorrow: "Tomorrow" },
    category: { music: "Music", stage: "Theatre and dance", comedy: "Comedy", arts: "Arts, books and film", sports: "Sports", festival: "Festivals", market: "Markets", learning: "Classes and talks", community: "Community" },
    categoryTitle: { music: "Concerts and live music in Moncton", stage: "Theatre and dance shows in Moncton", comedy: "Comedy shows in Moncton", arts: "Arts, book and film events in Moncton", sports: "Sports events in Moncton", festival: "Festivals in Moncton", market: "Markets in Moncton", learning: "Classes, workshops and talks in Moncton", community: "Community events in Moncton" },
    city: { moncton: "Moncton", dieppe: "Dieppe", riverview: "Riverview" },
    event: {
      when: "When", where: "Where", price: "Price", language: "Language", ages: "Ages", registration: "Registration", kind: "Kind", until: (d) => `Until ${d}`, ongoing: (a, b) => `${a} to ${b}`,
      allDates: "All dates", moreDates: (n) => (n === 1 ? "1 more date" : `${n} more dates`), free: "Free", from: (p) => `From ${p}`, range: (a, b) => `${a} to ${b}`, to: "to",
      languages: (l) => (l.length > 1 ? "English and French" : l[0] === "fr" ? "French" : "English"),
      tickets: "Tickets", registrationText: { required: "Needed ahead of time", none: "Not needed", full: "Full", soldout: "Sold out" },
      status: { cancelled: "Cancelled", postponed: "Postponed", rescheduled: "Rescheduled" },
      statusHelp: "The organizer announced a change. Check the official page.",
      noTime: "Time not listed",
      timeUnknown: "The source gives no time.",
      placeUnknown: (c) => `Somewhere in ${c}. The source does not name the place.`,
      official: (h) => `See it on ${h}`, addToCalendar: "Add to my calendar", googleCalendar: "Add to Google Calendar", map: "Find it on a map",
      sourcesTitle: "Where this comes from", sourcesIntro: "Details change. The official page has the last word.", postedBy: (w) => `listed by ${w}`, report: "Report a mistake", passed: "This event has passed.", passedHelp: "The page stays up for a while so that links to it keep working.", check: "Check before you go", back: "All events",
    },
    subscribe: {
      title: "Get these events in your calendar",
      intro: "Subscribe once and new events show up in your own calendar app by themselves. No account, no email address.",
      how: "How to subscribe",
      steps: ["Copy the address of the calendar you want.", "In your calendar app, look for “Subscribe to calendar” or “Add from URL”.", "Paste the address. The app checks for new events on its own."],
      feedsTitle: "Calendars", everything: "Everything", copy: "Copy address", copied: "Copied", open: "Open in calendar app",
      note: "Google Calendar only takes new addresses on a computer, and can need up to a day to show changes.",
    },
    footer: { months: "By month", updated: "Last updated", notOfficial: "An independent project. Not run by any city, venue or organizer listed here.", contact: "Contact", report: "Report a mistake", madeBy: "Made by", code: "Source code", browse: "Browse by kind", site: "This site", stale: (d) => `This list has not been updated since ${d}. Check the official page before you go.` },
    notFound: { title: "This page is gone, or it moved", text: "Events leave the site some months after they have passed.", link: "See what’s on now" },
  },
  fr: {
    siteName: "Événements Moncton",
    tagline: "Tout ce qui se passe à Moncton, à Dieppe et à Riverview, recueilli chaque jour auprès des gens qui l’organisent.",
    lead: "Recueilli chaque jour dans les calendriers d’ici. Plus la marée est haute, plus il y a à faire ce jour-là.",
    heading: "Quoi faire à Moncton, à Dieppe et à Riverview",
    otherLanguage: "English",
    skip: "Aller aux événements",
    nav: { label: "Principale", all: "Tout voir", today: "Aujourd’hui", weekend: "En fin de semaine", month: "Ce mois-ci", subscribe: "S’abonner", about: "À propos" },
    tide: {
      label: "Les trois prochaines semaines",
      monthLabel: "Les jours du mois",
      one: "événement",
      many: "événements",
      none: "rien d’annoncé",
      word: (n) => (n < 2 ? "événement" : "événements"),
    },
    filters: {
      label: "Trouver un événement", search: "Rechercher", searchHint: "Artiste, spectacle, salle…", kind: "Genre", anyKind: "Tous les genres", place: "Où", anyPlace: "Partout", from: "À partir du",
      one: "événement", many: "événements",
      free: "Gratuit", family: "En famille", more: "Filtres", clear: "Effacer les filtres", count: (n) => pluriel(n, "événement", "événements"), none: "Rien ne correspond à ces filtres.", noneHelp: "Essayez moins de filtres ou un autre mot.",
    },
    views: {
      today: { title: "Quoi faire à Moncton aujourd’hui", intro: (d) => d.charAt(0).toUpperCase() + d.slice(1), empty: "Plus rien d’annoncé pour aujourd’hui." },
      weekend: { title: "Quoi faire à Moncton en fin de semaine", intro: (a, b) => `Du vendredi soir ${a} au dimanche ${b}`, empty: "Rien d’annoncé pour l’instant en fin de semaine." },
      month: { title: (m) => `Événements à Moncton en ${m}`, intro: "Moncton, Dieppe et Riverview", empty: "Rien d’annoncé pour l’instant ce mois-là." },
      free: { title: "Activités gratuites à Moncton", intro: "Les événements annoncés comme gratuits par leurs organisateurs." },
      family: { title: "Activités en famille à Moncton", intro: "Pour les enfants, les ados et les adultes qui les accompagnent." },
      ongoing: "À l’affiche un bout de temps",
      kindIntro: "Moncton, Dieppe et Riverview",
      emptyKind: "Rien de ce genre n’est annoncé pour l’instant.",
      all: "Voir tous les événements",
      otherMonths: "Autres mois",
      browse: "Parcourir",
      feed: "Les ajouter à mon calendrier",
    },
    seo: {
      home: "Événements à Moncton : quoi faire à Moncton, à Dieppe et à Riverview",
      homeText: (n) => `${pluriel(n, "événement à venir", "événements à venir")} dans le Grand Moncton : concerts, théâtre, humour, marchés, activités en famille et sorties gratuites. Mis à jour chaque jour.`,
      todayText: (d, n) => `Ce qui se passe à Moncton, à Dieppe et à Riverview le ${d}${n ? ` : ${pluriel(n, "événement", "événements")}, avec l’heure, le lieu et le prix` : ""}. Mis à jour chaque jour.`,
      weekendText: (a, b, n) => `Ce qui se passe à Moncton, à Dieppe et à Riverview du vendredi soir ${a} au dimanche ${b}${n ? ` : ${pluriel(n, "événement", "événements")}, avec l’heure, le lieu et le prix` : ""}.`,
      monthText: (m, n) => `${n ? pluriel(n, "événement", "événements") : "Ce qui se passe"} à Moncton, à Dieppe et à Riverview en ${m} : concerts, spectacles, marchés, activités en famille et plus, avec l’heure, le lieu et le prix.`,
      topicText: (x, n) => `${x}, à Dieppe et à Riverview. ${n ? `${pluriel(n, "événement", "événements")} à venir, avec` : "Avec"} la date, l’heure, le lieu et le prix. Mis à jour chaque jour.`,
      event: (x, d, p) => `${x} | ${d}, ${p}`,
      image: "Événements Moncton : quoi faire à Moncton, à Dieppe et à Riverview",
    },
    relative: { today: "Aujourd’hui", tomorrow: "Demain" },
    category: { music: "Musique", stage: "Théâtre et danse", comedy: "Humour", arts: "Arts, livres et cinéma", sports: "Sports", festival: "Festivals", market: "Marchés", learning: "Cours et causeries", community: "Communauté" },
    categoryTitle: { music: "Concerts et musique à Moncton", stage: "Théâtre et danse à Moncton", comedy: "Spectacles d’humour à Moncton", arts: "Arts, livres et cinéma à Moncton", sports: "Événements sportifs à Moncton", festival: "Festivals à Moncton", market: "Marchés à Moncton", learning: "Cours, ateliers et causeries à Moncton", community: "Événements communautaires à Moncton" },
    city: { moncton: "Moncton", dieppe: "Dieppe", riverview: "Riverview" },
    event: {
      when: "Quand", where: "Où", price: "Prix", language: "Langue", ages: "Âges", registration: "Inscription", kind: "Genre", until: (d) => `Jusqu’au ${d}`, ongoing: (a, b) => `Du ${a} au ${b}`,
      allDates: "Toutes les dates", moreDates: (n) => (n === 1 ? "1 autre date" : `${n} autres dates`), free: "Gratuit", from: (p) => `À partir de ${p}`, range: (a, b) => `De ${a} à ${b}`, to: "à",
      languages: (l) => (l.length > 1 ? "Français et anglais" : l[0] === "fr" ? "Français" : "Anglais"),
      tickets: "Billets", registrationText: { required: "Obligatoire à l’avance", none: "Pas nécessaire", full: "Complet", soldout: "Complet" },
      status: { cancelled: "Annulé", postponed: "Reporté", rescheduled: "Date changée" },
      statusHelp: "L’organisateur a annoncé un changement. Vérifiez la page officielle.",
      noTime: "Heure à voir",
      timeUnknown: "La source ne donne pas d’heure.",
      placeUnknown: (c) => `Quelque part à ${c}. La source ne nomme pas l’endroit.`,
      official: (h) => `Voir sur ${h}`, addToCalendar: "Ajouter à mon calendrier", googleCalendar: "Ajouter à Google Agenda", map: "Voir sur une carte",
      sourcesTitle: "D’où vient cette information", sourcesIntro: "Les détails peuvent changer. La page officielle a le dernier mot.", postedBy: (w) => `annoncé par ${w}`, report: "Signaler une erreur", passed: "Cet événement est passé.", passedHelp: "La page reste en ligne un certain temps pour que les liens fonctionnent encore.", check: "À vérifier avant de partir", back: "Tous les événements",
    },
    subscribe: {
      title: "Recevez ces événements dans votre calendrier",
      intro: "Abonnez-vous une fois et les nouveaux événements s’ajoutent tout seuls à votre application de calendrier. Pas de compte, pas d’adresse courriel.",
      how: "Comment s’abonner",
      steps: ["Copiez l’adresse du calendrier voulu.", "Dans votre application, cherchez « S’abonner à un calendrier » ou « Ajouter à partir de l’URL ».", "Collez l’adresse. L’application vérifie ensuite les nouveautés d’elle-même."],
      feedsTitle: "Calendriers", everything: "Tout", copy: "Copier l’adresse", copied: "Copié", open: "Ouvrir dans l’application",
      note: "Google Agenda accepte les nouvelles adresses seulement sur un ordinateur, et peut prendre jusqu’à une journée pour afficher les changements.",
    },
    footer: { months: "Par mois", updated: "Dernière mise à jour", notOfficial: "Un projet indépendant, qui n’est géré par aucune des villes, des salles ou des organisations nommées ici.", contact: "Nous écrire", report: "Signaler une erreur", madeBy: "Réalisé par", code: "Code source", browse: "Parcourir par genre", site: "Ce site", stale: (d) => `Cette liste n’a pas été mise à jour depuis le ${d}. Vérifiez la page officielle avant de partir.` },
    notFound: { title: "Cette page n’existe plus, ou elle a changé d’adresse", text: "Les événements quittent le site quelques mois après leur date.", link: "Voir ce qui se passe maintenant" },
  },
};

export const CONTACT = "support@northedge.app";
/** Questions and mistakes go to the company's own form. This site has none. */
export const CONTACT_PAGE = "https://northedge.app/contact/?about=events-moncton";
export const MAKER = { name: "Northedge", url: "https://northedge.app" };
export const REPOSITORY = "https://github.com/renanr0cha/events-moncton";
