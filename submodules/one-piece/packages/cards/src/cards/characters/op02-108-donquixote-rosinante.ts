import type { CharacterCard } from "@tcg/op-types";
import { op02DonquixoteRosinante108I18n } from "./op02-108-donquixote-rosinante.i18n.ts";

export const op02DonquixoteRosinante108: CharacterCard = {
  id: "OP02-108",
  canonicalId: "OP02-108",
  slug: "donquixote-rosinante/op02-108",
  name: "Donquixote Rosinante",
  printings: [
    {
      id: "OP02-108",
      artId: "OP02-108",
      setCode: "OP02",
      collectorNumber: "108",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-108.jpg",
    },
    {
      id: "OP02-108_p1",
      artId: "OP02-108_p1",
      setCode: "OP02",
      collectorNumber: "108",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-108_p1.jpg",
    },
    {
      id: "OP02-108_r1",
      artId: "OP02-108_r1",
      setCode: "OP02",
      collectorNumber: "108",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-108_r1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "C",
  setId: "OP02",
  cost: 2,
  power: 2000,
  counter: 1000,
  traits: ["Navy", "Donquixote Pirates"],
  attribute: "special",
  effect:
    "[Blocker] (After your opponent declares an attack, you may rest this card to make it the new target of the attack.)",
  effects: {
    keywords: ["blocker"],
  },
  i18n: op02DonquixoteRosinante108I18n,
};
