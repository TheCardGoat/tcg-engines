// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuCarsonTevaTheresSomethingGoingOn = {
  title: "Carson Teva",
  subtitle: "There's Something Going On",
  cost: 2,
  hp: 4,
  power: 1,
  text: "Support (When you play this unit, you may attack with another unit. It gains this unit's other abilities for this attack.)\nWhile attacking, this unit deals combat damage before the defender.",
  unique: true,
  id: "7521690984",
  rarity: "rare",
  aspects: ["cunning", "heroism"],
  traits: ["new republic"],
  arena: "ground",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 202,
  },
  setCodes: [
    {
      set: "ASH",
      number: 202,
    },
  ],
  internalName: "carson-teva#theres-something-going-on",
  cardType: "unit",
  canonicalId: "carson-teva#theres-something-going-on",
  slug: "carson-teva-theres-something-going-on",
  name: "Carson Teva",
  printings: [
    {
      id: "ASH_202",
      artId: "52691",
      setCode: "ASH",
      collectorNumber: "202",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//08010202_EN_Carson_Teva_b5c9b36ee1.png",
    },
    {
      id: "5199228687",
      artId: "swu-db:5199228687",
      setCode: "ASH",
      collectorNumber: "809",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/809.png",
    },
    {
      id: "6547849620",
      artId: "swu-db:6547849620",
      setCode: "ASH",
      collectorNumber: "903",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/903.png",
    },
    {
      id: "6938382591",
      artId: "swu-db:6938382591",
      setCode: "ASH",
      collectorNumber: "466",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/466.png",
    },
    {
      id: "8595176091",
      artId: "swu-db:8595176091",
      setCode: "ASH",
      collectorNumber: "856",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/856.png",
    },
    {
      id: "9654096039",
      artId: "swu-db:9654096039",
      setCode: "ASH",
      collectorNumber: "704",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/704.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "constant",
      text: "While attacking, this unit deals combat damage before the defender.",
      conditions: [{ type: "sourceIsAttacking" }],
      effects: [{ type: "combatDamageFirst", target: { type: "self" } }],
    },
  ],
} satisfies SwuUnitCard;

export default swuCarsonTevaTheresSomethingGoingOn;
