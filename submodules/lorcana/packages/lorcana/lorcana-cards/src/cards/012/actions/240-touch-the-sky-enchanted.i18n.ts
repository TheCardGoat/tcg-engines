import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const touchTheSkyEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Touch the Sky",
    text: "Move a character of yours to a location for free. Then, draw cards equal to that location's {L}.",
  },
  de: {
    name: "Touch the Sky",
    text: "Wähle einen deiner Charaktere und bewege ihn kostenlos zu einem Ort. Dann ziehe so viele Karten, wie der {L}-Wert des Ortes beträgt.",
  },
  fr: {
    name: "Vers le ciel",
    text: [
      {
        title:
          "(Vous pouvez {E} un personnage coûtant 2 ou plus pour chanter cette chanson gratuitement.)",
      },
      {
        title:
          "Déplacez gratuitement l'un de vos personnages sur un lieu. Ensuite, piochez autant de cartes que le {L} de ce lieu.",
      },
    ],
  },
  it: {
    name: "Il Cielo Toccherò",
    text: [
      {
        title:
          "(Un personaggio con costo 2 o superiore può {E} per cantare questa canzone gratis.)",
      },
      {
        title:
          "Sposta un tuo personaggio in un luogo gratis. Poi, pesca carte pari al {L} di quel luogo.",
      },
    ],
  },
  es: {
    name: "Toca el cielo",
    text: "Mueve un personaje tuyo a una ubicación de forma gratuita. Luego, roba cartas iguales a {L} de esa ubicación.",
  },
};
