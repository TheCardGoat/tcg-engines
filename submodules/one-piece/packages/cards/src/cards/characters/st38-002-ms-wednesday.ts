import type { CharacterCard } from "@tcg/op-types";
import { st38MsWednesday002I18n } from "./st38-002-ms-wednesday.i18n.ts";

export const st38MsWednesday002: CharacterCard = {
  id: "ST38-002",
  canonicalId: "ST38-002",
  slug: "ms-wednesday/st38-002",
  name: "Ms. Wednesday",
  printings: [
    {
      id: "ST38-002",
      artId: "ST38-002",
      setCode: "ST38",
      collectorNumber: "002",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-002.png",
    },
    {
      id: "ST38-002_p1",
      artId: "ST38-002_p1",
      setCode: "ST38",
      collectorNumber: "002",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-002_p1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "C",
  setId: "ST38",
  cost: 5,
  power: 6000,
  counter: 2000,
  traits: ["Baroque Works"],
  attribute: "slash",
  i18n: st38MsWednesday002I18n,
};
