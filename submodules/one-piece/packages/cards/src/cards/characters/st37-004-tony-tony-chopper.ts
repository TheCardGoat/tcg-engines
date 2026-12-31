import type { CharacterCard } from "@tcg/op-types";
import { st37TonyTonyChopper004I18n } from "./st37-004-tony-tony-chopper.i18n.ts";

export const st37TonyTonyChopper004: CharacterCard = {
  id: "ST37-004",
  canonicalId: "ST37-004",
  slug: "tony-tony-chopper/st37-004",
  name: "Tony Tony.Chopper",
  printings: [
    {
      id: "ST37-004",
      artId: "ST37-004",
      setCode: "ST37",
      collectorNumber: "004",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-004.png",
    },
    {
      id: "ST37-004_p1",
      artId: "ST37-004_p1",
      setCode: "ST37",
      collectorNumber: "004",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-004_p1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "C",
  setId: "ST37",
  cost: 4,
  power: 6000,
  counter: 1000,
  traits: ["Animal", "Alabasta", "Straw Hat Crew"],
  attribute: "strike",
  i18n: st37TonyTonyChopper004I18n,
};
