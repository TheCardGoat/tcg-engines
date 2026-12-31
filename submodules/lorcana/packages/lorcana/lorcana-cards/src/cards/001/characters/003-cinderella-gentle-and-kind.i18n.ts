import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const cinderellaGentleAndKindI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Cinderella",
    version: "Gentle and Kind",
    text: [
      {
        title: "Singer 5",
      },
      {
        title: "A WONDERFUL DREAM",
        description: "{E} — Remove up to 3 damage from chosen Princess character.",
      },
    ],
  },
  de: {
    name: "Cinderella",
    version: "Behutsam und freundlich",
    text: [
      {
        title: "<Singen> 5 (Die Kosten dieses Charakters gelten als 5 für das Singen von Liedern.)",
      },
      {
        title: "Ein wundervoller Traum",
        description: "{E} — Entferne bis zu 3 Schaden von einer Prinzessin deiner Wahl.",
      },
    ],
  },
  fr: {
    name: "Cendrillon",
    version: "Douce et charmante",
    text: [
      {
        title:
          "<Mélomane> 5 (Ce personnage est considéré comme ayant un coût de 5 pour chanter des chansons.)",
      },
      {
        title: "Un rêve magnifique",
        description: "{E} — Choisissez un personnage Princesse et retirez-lui jusqu'à 3 dommages.",
      },
    ],
  },
  it: {
    name: "Cenerentola",
    version: "Buona e Gentile",
    text: [
      {
        title: "<Melodioso> 5",
      },
      {
        title: "Un Sogno Meraviglioso",
        description: "{E} — Rimuovi fino a 3 danni da un personaggio Principessa a tua scelta.",
      },
    ],
  },
  es: {
    name: "Cenicienta",
    version: "Gentil y amable",
    text: [
      {
        title: "Cantante 5",
      },
      {
        title: "UN SUEÑO MARAVILLOSO",
        description: "{E}: Elimina hasta 3 daños del personaje Princesa elegido.",
      },
    ],
  },
};
