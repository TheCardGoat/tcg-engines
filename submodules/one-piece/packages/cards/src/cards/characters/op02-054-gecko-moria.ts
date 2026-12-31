import type { CharacterCard } from "@tcg/op-types";
import { op02GeckoMoria054I18n } from "./op02-054-gecko-moria.i18n.ts";

export const op02GeckoMoria054: CharacterCard = {
  id: "OP02-054",
  canonicalId: "OP02-054",
  slug: "gecko-moria/op02-054",
  name: "Gecko Moria",
  printings: [
    {
      id: "OP02-054",
      artId: "OP02-054",
      setCode: "OP02",
      collectorNumber: "054",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-054.jpg",
    },
    {
      id: "OP02-054_r1",
      artId: "OP02-054_r1",
      setCode: "OP02",
      collectorNumber: "054",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-054_r1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "C",
  setId: "OP02",
  cost: 4,
  power: 6000,
  counter: 1000,
  traits: ["The Seven Warlords of the Sea", "Thriller Bark Pirates"],
  attribute: "special",
  i18n: op02GeckoMoria054I18n,
};
