import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const beOurGuestCC2PromoI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Be Our Guest",
    text: "Look at the top 4 cards of your deck. You may reveal a character card and put it into your hand. Put the rest on the bottom of your deck in any order.",
  },
  de: {
    name: "Sei hier Gast!",
    text: "Schaue dir die obersten 4 Karten deines Decks an. Du darfst 1 Charakterkarte daraus aufdecken und auf deine Hand nehmen. Lege die restlichen Karten in beliebiger Reihenfolge unter dein Deck.",
  },
  fr: {
    name: "C'est la Fête",
    text: [
      {
        title:
          "(Vous pouvez {E} un personnage coûtant 2 ou plus pour chanter cette chanson gratuitement.)",
      },
      {
        title:
          "Regardez les 4 cartes du dessus de votre pioche. Vous pouvez révéler une carte Personnage parmi elles et l'ajouter à votre main. Placez les autres sous votre pioche, dans l'ordre de votre choix.",
      },
    ],
  },
  it: {
    name: "Stia Con Noi",
    text: [
      {
        title:
          "(Un personaggio con costo 2 o superiore può {E} per cantare questa canzone gratis.)",
      },
      {
        title:
          "Guarda le prime 4 carte del tuo mazzo. Puoi rivelare una carta personaggio e aggiungerla alla tua mano. Metti il resto in fondo al tuo mazzo in qualsiasi ordine.",
      },
    ],
  },
  es: {
    name: "Sea nuestro invitado",
    text: "Mira las 4 primeras cartas de tu mazo. Puedes revelar una carta de personaje y ponerla en tu mano. Coloque el resto en el fondo de su plataforma en cualquier orden.",
  },
};
