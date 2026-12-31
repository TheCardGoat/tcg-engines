// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_IC27/events/breaking-in.ts";

export const swuBreakingIn = {
  title: "Breaking In",
  cost: 2,
  text: "Attack with a unit. It gets +2/+0 and gains Saboteur for this attack. (When this unit attacks, ignore Sentinel and defeat the defender's Shields.)",
  unique: false,
  rules:
    "If you play Breaking In, you must attack with a unit, if able. Units must be ready in order to attack.\n",
  id: "4910017138",
  rarity: "common",
  aspects: ["cunning"],
  traits: ["tactic"],
  types: ["event"],
  setId: {
    set: "TWI",
    number: 224,
  },
  setCodes: [
    {
      set: "TWI",
      number: 224,
    },
  ],
  internalName: "breaking-in",
  cardType: "event",
  canonicalId: "breaking-in",
  slug: "breaking-in",
  name: "Breaking In",
  printings: [
    {
      id: "TWI_224",
      artId: "15296",
      setCode: "TWI",
      collectorNumber: "224",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0301224_EN_Breaking_In_7f1ba706c4.png",
    },
    {
      id: "9465976910",
      artId: "15296",
      setCode: "TWI",
      collectorNumber: "224",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0331224_EN_Breaking_In_f05f1d2c98.png",
    },
    {
      id: "4704341701",
      artId: "15296",
      setCode: "TWI",
      collectorNumber: "489",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0302489_EN_Breaking_In_bb7de4e4ec.png",
    },
    {
      id: "8941085860",
      artId: "15296",
      setCode: "TWI",
      collectorNumber: "489",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0332489_EN_Breaking_In_befc2d6328.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, [
    "Attack with a unit. It gets +2/+0 and gains Saboteur for this attack. (When this unit attacks, ignore Sentinel and defeat the defender's Shields.)",
  ]),
} satisfies SwuEventCard;

export default swuBreakingIn;
