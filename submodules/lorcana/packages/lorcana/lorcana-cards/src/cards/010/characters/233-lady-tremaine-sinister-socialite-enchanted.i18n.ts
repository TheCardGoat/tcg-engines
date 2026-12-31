import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const ladyTremaineSinisterSocialiteEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Lady Tremaine",
    version: "Sinister Socialite",
    text: [
      {
        title: "Boost 2 {I}",
      },
      {
        title: "EXPEDIENT SCHEMES",
        description:
          "Whenever this character quests, if you've put a card under her this turn, you may play an action with cost 5 or less from your discard for free, then put that action card on the bottom of your deck instead of into your discard.",
      },
    ],
  },
  de: {
    name: "Gräfin Tremaine",
    version: "Unheilbringende Prominenz",
    text: [
      {
        title:
          "<Stärken> 2 {I} (Einmal während deines Zuges darfst du 2 {I} bezahlen, um die oberste Karte deines Decks verdeckt unter diesen Charakter zu legen.)",
      },
      {
        title: "Zweckmäßige Intrigen",
        description:
          "Jedes Mal, wenn dieser Charakter erkundet, falls du in diesem Zug mindestens eine Karte unter diesen Charakter gelegt hast, darfst du eine Aktionskarte von deinem Ablagestapel, die 5 oder weniger kostet, kostenlos ausspielen. Lege sie danach unter dein Deck.",
      },
    ],
  },
  fr: {
    name: "Madame de Trémaine",
    version: "Mondaine sinistre",
    text: [
      {
        title:
          "<Boost> 2 {I} (Une fois durant votre tour, vous pouvez payer 2 {I} pour placer la carte du dessus de votre pioche sous cette carte, face cachée.)",
      },
      {
        title: "Plans opportunistes",
        description:
          "Chaque fois que ce personnage est envoyé à l'aventure, si vous avez placé une carte sous lui ce tour-ci, vous pouvez jouer gratuitement une action coûtant 5 ou moins de votre défausse. Placez-la ensuite sous votre pioche.",
      },
    ],
  },
  it: {
    name: "La Matrigna",
    version: "Nobildonna Sinistra",
    text: [
      {
        title:
          "<Potenziamento> 2 {I} (Una volta durante il tuo turno, puoi pagare 2 {I} per mettere la prima carta del tuo mazzo a faccia in giù sotto a questo personaggio.)",
      },
      {
        title: "Complotti Vantaggiosi",
        description:
          "Ogni volta che questo personaggio va all'avventura, se hai messo una carta sotto di esso in questo turno, puoi giocare un'azione con costo 5 o inferiore dai tuoi scarti gratis, poi metti quella carta azione in fondo al tuo mazzo invece che nei tuoi scarti.",
      },
    ],
  },
  es: {
    name: "Señora tremaine",
    version: "Socialité siniestro",
    text: [
      {
        title: "Impulsar 2 {I}",
      },
      {
        title: "ESQUEMAS EXPEDIENTES",
        description:
          "Siempre que este personaje realice una misión, si has puesto una carta debajo de ella este turno, puedes jugar una acción con costo 5 o menos de tu descarte de forma gratuita, luego poner esa carta de acción en la parte inferior de tu mazo en lugar de en tu descarte.",
      },
    ],
  },
};
