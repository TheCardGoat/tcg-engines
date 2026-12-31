// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuGozantiAssaultCarrier = {
  title: "Gozanti Assault Carrier",
  cost: 5,
  hp: 6,
  power: 4,
  text: "Support (When you play this unit, you may attack with another unit. It gains this unit's other abilities for this attack.)\nOn Attack: This unit gains Sentinel for this phase.",
  unique: false,
  id: "8244257655",
  rarity: "uncommon",
  aspects: ["command", "villainy"],
  traits: ["imperial", "vehicle", "capital ship"],
  arena: "space",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 99,
  },
  setCodes: [
    {
      set: "ASH",
      number: 99,
    },
  ],
  internalName: "gozanti-assault-carrier",
  cardType: "unit",
  canonicalId: "gozanti-assault-carrier",
  slug: "gozanti-assault-carrier",
  name: "Gozanti Assault Carrier",
  printings: [
    {
      id: "ASH_099",
      artId: "52177",
      setCode: "ASH",
      collectorNumber: "99",
      rarity: "uncommon",
      imageUrl:
        "https://cdn.starwarsunlimited.com//08010099_EN_Gozanti_Assault_Carrier_cd85db3270.png",
    },
    {
      id: "3115070986",
      artId: "swu-db:3115070986",
      setCode: "ASH",
      collectorNumber: "363",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/363.png",
    },
    {
      id: "6296849214",
      artId: "swu-db:6296849214",
      setCode: "ASH",
      collectorNumber: "601",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/601.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "triggered",
      text: "On Attack: This unit gains Sentinel for this phase.",
      trigger: { event: "attack" },
      effects: [
        { type: "gainKeyword", keyword: "sentinel", duration: "phase", target: { type: "self" } },
      ],
    },
  ],
} satisfies SwuUnitCard;

export default swuGozantiAssaultCarrier;
