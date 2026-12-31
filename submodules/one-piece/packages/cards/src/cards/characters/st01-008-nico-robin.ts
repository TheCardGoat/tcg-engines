import type { CharacterCard } from "@tcg/op-types";
import { printing, strawHat } from "../st01-helpers.ts";
import { st01NicoRobin008I18n } from "./st01-008-nico-robin.i18n.ts";

export const st01NicoRobin008: CharacterCard = {
  id: "ST01-008",
  canonicalId: "ST01-008",
  slug: "nico-robin/st01-008",
  name: "Nico Robin",
  printings: [
    printing("ST01-008", "C"),
    {
      id: "ST01-008_p1",
      artId: "ST01-008_p1",
      setCode: "ST01",
      collectorNumber: "008",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST01-008_p1.png",
    },
    {
      id: "ST01-008_p2",
      artId: "ST01-008_p2",
      setCode: "ST01",
      collectorNumber: "008",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST01-008_p2.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "C",
  setId: "ST01",
  cost: 3,
  power: 5000,
  counter: 1000,
  traits: strawHat,
  attribute: "wisdom",
  i18n: st01NicoRobin008I18n,
};
