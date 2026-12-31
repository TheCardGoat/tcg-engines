import type { CharacterCard } from "@tcg/op-types";
import { st22PortgasDAce010I18n } from "./st22-010-portgas-d-ace.i18n.ts";
export const st22PortgasDAce010: CharacterCard = {
  id: "ST22-010",
  canonicalId: "ST22-010",
  slug: "portgas-d-ace/st22-010",
  name: "Portgas.D.Ace",
  printings: [
    {
      id: "ST22-010",
      artId: "ST22-010",
      setCode: "ST22",
      collectorNumber: "010",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST22-010.png",
    },
    {
      id: "ST22-010_p1",
      artId: "ST22-010_p1",
      setCode: "ST22",
      collectorNumber: "010",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST22-010_p1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "C",
  setId: "ST22",
  cost: 5,
  power: 6000,
  counter: 2000,
  traits: ["Whitebeard Pirates"],
  attribute: "special",
  i18n: st22PortgasDAce010I18n,
};
