import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const cantHoldItBackAnymoreEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Can't Hold It Back Anymore",
    text: "Exert chosen opposing character. Move all damage counters from all other characters to that character.",
  },
  de: {
    name: "Die Kraft, sie ist grenzenlos",
    text: "Erschöpfe einen gegnerischen Charakter deiner Wahl. Verschiebe alle Schadensmarker von allen anderen Charakteren zu dem gewählten Charakter.",
  },
  fr: {
    name: "Je ne mentirai plus jamais",
    text: [
      {
        title:
          "(Vous pouvez {E} un personnage coûtant 4 ou plus pour chanter cette chanson gratuitement.)",
      },
      {
        title:
          "Choisissez un personnage adverse et épuisez-le. Déplacez tous les dommages de tous les autres personnages sur le personnage ainsi choisi.",
      },
    ],
  },
  it: {
    name: "Che Il Cuore Mi Guidi un Po'",
    text: [
      {
        title:
          "(Un personaggio con costo 4 o superiore può {E} per cantare questa canzone gratis.)",
      },
      {
        title:
          "Impegna un personaggio avversario a tua scelta. Sposta tutti i segnalini danno da tutti gli altri personaggi a quel personaggio.",
      },
    ],
  },
  es: {
    name: "No puedo contenerlo más",
    text: "Ejercer el personaje contrario elegido. Mueve todos los contadores de daño de todos los demás personajes a ese personaje.",
  },
};
