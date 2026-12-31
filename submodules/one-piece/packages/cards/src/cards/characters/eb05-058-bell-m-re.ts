import type { CharacterCard } from "@tcg/op-types";
import { eb05BellMRe058I18n } from "./eb05-058-bell-m-re.i18n.ts";

export const eb05BellMRe058: CharacterCard = {
  id: "EB05-058",
  canonicalId: "EB05-058",
  slug: "bell-m-re/eb05-058",
  name: "Bell-mère",
  printings: [
    {
      id: "EB05-058",
      artId: "EB05-058",
      setCode: "EB05",
      collectorNumber: "058",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB05-058.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "C",
  setId: "EB05",
  cost: 4,
  power: 6000,
  counter: 1000,
  traits: ["East Blue", "Former Navy"],
  attribute: "ranged",
  i18n: eb05BellMRe058I18n,
};
