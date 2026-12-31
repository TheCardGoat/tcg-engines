// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUpgradeCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/upgrades/infiltrators-skill.ts";

export const swuInfiltratorsSkill = {
  title: "Infiltrator's Skill",
  cost: 1,
  text: "Attached unit gains Saboteur. (When this unit attacks, ignore Sentinel and defeat the defender's Shields.)",
  unique: false,
  upgradePower: 1,
  upgradeHp: 1,
  id: "0797226725",
  rarity: "common",
  aspects: ["aggression"],
  traits: ["learned"],
  types: ["upgrade"],
  setId: {
    set: "SOR",
    number: 166,
  },
  setCodes: [
    {
      set: "SOR",
      number: 166,
    },
  ],
  internalName: "infiltrators-skill",
  cardType: "upgrade",
  canonicalId: "infiltrators-skill",
  slug: "infiltrators-skill",
  name: "Infiltrator's Skill",
  printings: [
    {
      id: "SOR_166",
      artId: "363",
      setCode: "SOR",
      collectorNumber: "166",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com/SWH_01_166_Infiltrators_Skill_51a7fc5d9b.png",
    },
    {
      id: "9134443271",
      artId: "363",
      setCode: "SOR",
      collectorNumber: "166",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0131166en_Infiltrators_Skill_Foil_9794b4eaf7.png",
    },
    {
      id: "1483937888",
      artId: "363",
      setCode: "SOR",
      collectorNumber: "429",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0132429en_Infiltrators_Skill_HYP_Foil_0330d00c12.png",
    },
    {
      id: "5331404450",
      artId: "363",
      setCode: "SOR",
      collectorNumber: "429",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//SWH_01_429_Infiltrators_Skill_HYP_e1f8cfa804.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUpgradeCard;

export default swuInfiltratorsSkill;
