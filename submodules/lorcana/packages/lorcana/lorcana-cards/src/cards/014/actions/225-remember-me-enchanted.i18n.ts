import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const rememberMeEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Remember Me",
    text: [
      {
        title: "Sing Together 6",
        description:
          "(Any number of your or your teammates' characters with total cost 6 or more may {E} to sing this song for free.)",
      },
      {
        title:
          "For the rest of this turn, you may play characters from your discard. If you do, they enter play exerted and you can't play characters with the same name as characters you played this way this turn.",
      },
    ],
  },
  de: {
    name: "Denk stets an mich",
    text: [
      {
        title:
          "<Gemeinsam singen> 6 (Du kannst beliebig viele deiner Charaktere oder Charaktere deiner Teammitglieder, die zusammen 6 oder mehr kosten, {E}, damit sie dieses Lied kostenlos singen.)",
      },
      {
        title:
          "Du kannst in diesem Zug Charaktere aus deinem Ablagestapel ausspielen. Wenn du dies tust, werden diese erschöpft ausgespielt und du kannst in diesem Zug keine Charaktere mit demselben Namen spielen wie jene, die du auf diese Weise ausgespielt hast.",
      },
    ],
  },
  fr: {
    name: "Ne m’oublie pas",
    text: [
      {
        title:
          "<À l'unisson> 6 (Vous pouvez {E} n'importe quel nombre de vos personnages ou de personnages de vos coéquipiers coûtant au total 6 ou plus pour chanter cette chanson gratuitement.)",
      },
      {
        title:
          "Vous pouvez jouer des personnages de votre défausse pour le reste de ce tour. Si vous le faites, ces personnages entrent en jeu épuisés et vous ne pouvez pas jouer un personnage portant le même nom qu'un personnage ainsi joué pour le reste de ce tour.",
      },
    ],
  },
  it: {
    name: "Ricordami",
    text: [
      {
        title:
          "<Cantare Insieme> 6 (Un qualsiasi numero di personaggi tuoi o dei tuoi compagni di squadra con costo totale 6 o superiore può {E} per cantare questa canzone gratis.)",
      },
      {
        title:
          "Per il resto di questo turno, puoi giocare i personaggi dai tuoi scarti. Se lo fai, entrano in gioco impegnati e non puoi giocare personaggi con lo stesso nome di personaggi che hai giocato in questo modo in questo turno.",
      },
    ],
  },
  es: {
    name: "Remember Me",
    text: [
      {
        title: "Sing Together 6",
        description:
          "(Any number of your or your teammates' characters with total cost 6 or more may {E} to sing this song for free.)",
      },
      {
        title:
          "For the rest of this turn, you may play characters from your discard. If you do, they enter play exerted and you can't play characters with the same name as characters you played this way this turn.",
      },
    ],
  },
};
