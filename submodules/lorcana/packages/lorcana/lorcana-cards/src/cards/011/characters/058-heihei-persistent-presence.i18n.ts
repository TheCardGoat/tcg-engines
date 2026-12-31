import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const heiheiPersistentPresenceI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Heihei",
    version: "Persistent Presence",
    text: [
      {
        title: "HE'S BACK!",
        description:
          "When this character is banished in a challenge, return this card from your discard to your hand.",
      },
    ],
  },
  de: {
    name: "HeiHei",
    version: "Wiederkehrende Erscheinung",
    text: [
      {
        title: "Er ist zurück!",
        description:
          "Wenn dieser Charakter durch eine Herausforderung verbannt wird, nimm diese Karte aus deinem Ablagestapel zurück auf deine Hand.",
      },
    ],
  },
  fr: {
    name: "Heihei",
    version: "Volatile tenace",
    text: [
      {
        title: "Il est de retour",
        description:
          "Lorsque ce personnage est banni via un défi, renvoyez dans votre main cette carte de votre défausse.",
      },
    ],
  },
  it: {
    name: "Heihei",
    version: "Presenza Persistente",
    text: [
      {
        title: "È tornato!",
        description:
          "Quando questo personaggio viene esiliato in una sfida, riprendi in mano questa carta dai tuoi scarti.",
      },
    ],
  },
  es: {
    name: "Heihei",
    version: "Presencia persistente",
    text: [
      {
        title: "¡ESTÁ DE VUELTA!",
        description:
          "Cuando este personaje sea desterrado en un desafío, devuelve esta carta de tu descarte a tu mano.",
      },
    ],
  },
};
