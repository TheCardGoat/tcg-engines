import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const downInNewOrleansC2ChallengeI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Down in New Orleans",
    text: "Look at the top 3 cards of your deck. You may reveal a character, item, or location card with cost 6 or less and play it for free. Put the rest on the bottom of your deck in any order.",
  },
  de: {
    name: "In New Orleans",
    text: "Schaue dir die obersten 3 Karten deines Decks an. Du darfst 1 Charakter-, Gegenstands- oder Ortskarte, die 6 oder weniger kostet, daraus aufdecken und kostenlos ausspielen. Lege die restlichen Karten in beliebiger Reihenfolge unter dein Deck.",
  },
  fr: {
    name: "La Nouvelle-Orléans",
    text: [
      {
        title:
          "(Vous pouvez {E} un personnage coûtant 6 ou plus pour chanter cette chanson gratuitement.)",
      },
      {
        title:
          "Regardez les 3 premières cartes de votre pioche. Vous pouvez révéler parmi elles une carte Personnage, Objet ou Lieu coûtant 6 ou moins et la jouer gratuitement. Placez les autres cartes sous votre pioche, dans l'ordre de votre choix.",
      },
    ],
  },
  it: {
    name: "Benvenuto a New Orleans",
    text: [
      {
        title:
          "(Un personaggio con costo 6 o superiore può {E} per cantare questa canzone gratis.)",
      },
      {
        title:
          "Guarda le prime 3 carte del tuo mazzo. Puoi rivelare una carta personaggio, oggetto o luogo con costo 6 o inferiore e giocarla gratis. Metti il resto in fondo al tuo mazzo in qualsiasi ordine.",
      },
    ],
  },
  es: {
    name: "Abajo en Nueva Orleans",
    text: "Mira las 3 primeras cartas de tu mazo. Puedes revelar una carta de personaje, objeto o ubicación con un coste de 6 o menos y jugarla gratis. Coloque el resto en el fondo de su plataforma en cualquier orden.",
  },
};
