import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const goofySetForAdventureP3PromoI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Goofy",
    version: "Set for Adventure",
    text: [
      {
        title: "FAMILY VACATION",
        description:
          "Once during your turn, whenever this character moves to a location, you may move one of your other characters to that location for free. If you do, draw a card.",
      },
    ],
  },
  de: {
    name: "Goofy",
    version: "Bereit für ein Abenteuer",
    text: [
      {
        title: "Familienurlaub",
        description:
          "Einmal während deines Zuges, wenn dieser Charakter zu einem Ort bewegt wird, darfst du einen deiner anderen Charaktere kostenlos zu demselben Ort bewegen. Wenn du dies tust, ziehe 1 Karte.",
      },
    ],
  },
  fr: {
    name: "Dingo",
    version: "Prêt pour l'aventure",
    text: [
      {
        title: "Vacances en famille",
        description:
          "Une fois durant votre tour, lorsque ce personnage se déplace sur un lieu, vous pouvez déplacer gratuitement l'un de vos autres personnages sur ce lieu. Si vous le faites, piochez une carte.",
      },
    ],
  },
  it: {
    name: "Pippo",
    version: "Pronto per l'Avventura",
    text: [
      {
        title: "Vacanza in Famiglia",
        description:
          "Una volta durante il tuo turno, ogni volta che questo personaggio si sposta in un luogo, puoi spostare uno dei tuoi altri personaggi in quel luogo gratis. Se lo fai, pesca una carta.",
      },
    ],
  },
  es: {
    name: "Mentecato",
    version: "Listo para la aventura",
    text: [
      {
        title: "VACACIONES FAMILIARES",
        description:
          "Una vez durante tu turno, cada vez que este personaje se mueva a una ubicación, puedes mover a uno de tus otros personajes a esa ubicación de forma gratuita. Si lo haces, roba una carta.",
      },
    ],
  },
};
