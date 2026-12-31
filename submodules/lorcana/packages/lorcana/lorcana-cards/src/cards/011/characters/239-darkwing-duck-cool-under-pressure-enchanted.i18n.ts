import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const darkwingDuckCoolUnderPressureEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Darkwing Duck",
    version: "Cool Under Pressure",
    text: [
      {
        title: "Shift 5 {I}",
      },
      {
        title: "TAKE THAT!",
        description:
          "During your turn, whenever an item is banished, you may pay 1 {I} to deal 2 damage to chosen character.",
      },
      {
        title: "EVILDOERS BEWARE!",
        description: "This character can challenge ready Villain characters.",
      },
    ],
  },
  de: {
    name: "Darkwing Duck",
    version: "Cool unter Druck",
    text: [
      {
        title:
          "<Gestaltwandel> 5 {I} (Du kannst 5 {I} zahlen, um diesen Charakter auf einen deiner Darkwing-Duck-Charaktere auszuspielen.)",
      },
      {
        title: "Nimm das!",
        description:
          "Jedes Mal während deines Zuges, wenn ein Gegenstand verbannt wird, darfst du 1 {I} bezahlen, um einem Charakter deiner Wahl 2 Schaden zuzufügen.",
      },
      {
        title: "Bösewichte aufgepasst!",
        description: "Dieser Charakter kann bereite Schurken herausfordern.",
      },
    ],
  },
  fr: {
    name: "Myster Mask",
    version: "De glace face à la pression",
    text: [
      {
        title:
          "<Alter> 5 {I} (Vous pouvez payer 5 {I} pour jouer ce personnage sur l'un de vos personnages Myster Mask.)",
      },
      {
        title: "Prends ça!",
        description:
          "Durant votre tour, chaque fois qu'un objet est banni, vous pouvez payer 1 {I} pour choisir un personnage et lui infliger 2 dommages.",
      },
      {
        title: "Malfaiteurs, prenez garde!",
        description: "Ce personnage peut défier des personnages Méchant redressés.",
      },
    ],
  },
  it: {
    name: "Darkwing Duck",
    version: "Calmo Sotto Pressione",
    text: [
      {
        title:
          "<Trasformazione> 5 {I} (Puoi pagare 5 {I} per giocare questa carta sopra a uno dei tuoi personaggi chiamato Darkwing Duck.)",
      },
      {
        title: "Prendi Questo!",
        description:
          "Durante il tuo turno, ogni volta che un oggetto viene esiliato, puoi pagare 1 {I} per infliggere 2 danni a un personaggio a tua scelta.",
      },
      {
        title: "Badate a Voi, Malvagi!",
        description: "Questo personaggio può sfidare i personaggi Cattivo preparati.",
      },
    ],
  },
  es: {
    name: "Pato Ala Oscura",
    version: "Enfriar bajo presión",
    text: [
      {
        title: "Cambio 5 {I}",
      },
      {
        title: "¡TOMA ESO!",
        description:
          "Durante tu turno, siempre que un objeto sea desterrado, puedes pagar 1 {I} para causar 2 daños al personaje elegido.",
      },
      {
        title: "¡CUIDADO CON LOS MALVADOS!",
        description: "Este personaje puede desafiar a los personajes villanos preparados.",
      },
    ],
  },
};
