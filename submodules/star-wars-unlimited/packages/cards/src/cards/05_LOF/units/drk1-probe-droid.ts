// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_IC27/units/drk1-probe-droid.ts";

export const swuDrk1ProbeDroid = {
  title: "DRK-1 Probe Droid",
  cost: 2,
  hp: 3,
  power: 2,
  text: "When Played: You may defeat a non-<uq> (non-unique) upgrade.",
  unique: false,
  id: "1093502388",
  rarity: "common",
  aspects: ["aggression"],
  traits: ["droid"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "LOF",
    number: 155,
  },
  setCodes: [
    {
      set: "LOF",
      number: 155,
    },
  ],
  internalName: "drk1-probe-droid",
  cardType: "unit",
  canonicalId: "drk1-probe-droid",
  slug: "drk1-probe-droid",
  name: "DRK-1 Probe Droid",
  printings: [
    {
      id: "LOF_155",
      artId: "27799",
      setCode: "LOF",
      collectorNumber: "155",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05010155_EN_DRK_1_Probe_Droid_be1cf054dc.png",
    },
    {
      id: "3681886794",
      artId: "27799",
      setCode: "LOF",
      collectorNumber: "419",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05020419_EN_DRK_1_Probe_Droid_299123a91f.png",
    },
    {
      id: "7814128464",
      artId: "27799",
      setCode: "LOF",
      collectorNumber: "657",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05310657_EN_DRK_1_Probe_Droid_d8bc14fdfe.png",
    },
    {
      id: "6860491464",
      artId: "27799",
      setCode: "LOF",
      collectorNumber: "895",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05320895_EN_DRK_1_Probe_Droid_ad1889d542.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, [
    "When Played: You may defeat a non-<uq> (non-unique) upgrade.",
  ]),
} satisfies SwuUnitCard;

export default swuDrk1ProbeDroid;
