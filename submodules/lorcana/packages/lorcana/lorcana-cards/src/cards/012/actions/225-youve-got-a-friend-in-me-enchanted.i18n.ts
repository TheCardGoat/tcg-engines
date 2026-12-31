import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const youveGotAFriendInMeEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "You've Got a Friend in Me",
    text: "Look at the top 4 cards of your deck. You may reveal up to 2 Toy character cards and put them into your hand. Put the rest on the bottom of your deck in any order.",
  },
  de: {
    name: "Du hast 'n Freund in mir",
    text: "Schaue dir die obersten 4 Karten deines Decks an. Du darfst bis zu 2 Spielzeug-Charakterkarten daraus aufdecken und auf deine Hand nehmen. Lege die restlichen Karten in beliebiger Reihenfolge unter dein Deck.",
  },
  fr: {
    name: "Je suis ton ami",
    text: [
      {
        title:
          "(Vous pouvez {E} un personnage coûtant 3 ou plus pour chanter cette chanson gratuitement.)",
      },
      {
        title:
          "Regardez les 4 cartes du dessus de votre pioche. Vous pouvez révéler jusqu'à 2 cartes Personnage Jouet parmi elles et les ajouter à votre main. Placez les autres cartes sous votre pioche, dans l'ordre de votre choix.",
      },
    ],
  },
  it: {
    name: "Hai Un Amico In Me",
    text: [
      {
        title:
          "(Un personaggio con costo 3 o superiore può {E} per cantare questa canzone gratis.)",
      },
      {
        title:
          "Guarda le prime 4 carte del tuo mazzo. Puoi rivelare fino a 2 carte personaggio Giocattolo e aggiungerle alla tua mano. Metti il resto in fondo al tuo mazzo in qualsiasi ordine.",
      },
    ],
  },
  es: {
    name: "Tienes un amigo en mí",
    text: "Mira las 4 primeras cartas de tu mazo. Puedes revelar hasta 2 cartas de personaje de juguete y ponerlas en tu mano. Coloque el resto en el fondo de su plataforma en cualquier orden.",
  },
};
