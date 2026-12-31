import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const theColdNeverBotheredMeEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "The Cold Never Bothered Me",
    text: "Look at the top 4 cards of your deck. You may reveal a location card and put it into your hand. Put the rest into your discard. You pay 3 {I} less for the next location you play this turn.",
  },
  de: {
    name: "Die Kälte, sie ist nun ein Teil von mir",
    text: "Schaue dir die obersten 4 Karten deines Decks an. Du darfst 1 Ortskarte daraus aufdecken und auf deine Hand nehmen. Lege die restlichen Karten auf deinen Ablagestapel. Du zahlst 3 {I} weniger für den nächsten Ort, den du in diesem Zug ausspielst.",
  },
  fr: {
    name: "Le prix de la liberté",
    text: [
      {
        title:
          "(Vous pouvez {E} un personnage coûtant 3 ou plus pour chanter cette chanson gratuitement.)",
      },
      {
        title:
          "Regardez les 4 cartes du dessus de votre pioche. Vous pouvez révéler une carte Lieu parmi elles et l'ajouter à votre main. Placez les autres cartes dans votre défausse. Le prochain lieu que vous jouez ce tour-ci vous coûte 3 {I} de moins.",
      },
    ],
  },
  it: {
    name: "Da Oggi il Freddo è Casa Mia",
    text: [
      {
        title:
          "(Un personaggio con costo 3 o superiore può {E} per cantare questa canzone gratis.)",
      },
      {
        title:
          "Guarda le prime 4 carte del tuo mazzo. Puoi rivelare una carta luogo e aggiungerla alla tua mano. Metti il resto nei tuoi scarti. Paga 3 {I} in meno per giocare il tuo prossimo luogo per questo turno.",
      },
    ],
  },
  es: {
    name: "El frío nunca me molestó",
    text: "Mira las 4 primeras cartas de tu mazo. Puedes revelar una carta de ubicación y ponerla en tu mano. Pon el resto en tu descarte. Pagas 3 {I} menos por la siguiente ubicación en la que juegues este turno.",
  },
};
