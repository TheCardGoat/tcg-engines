// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuRedLeaderStrikeTheReactor = {
  title: "Red Leader",
  subtitle: "Strike the Reactor",
  cost: 7,
  hp: 6,
  power: 6,
  text: "Support (When you play this unit, you may attack with another unit. It gains this unit's other abilities for this attack.)\nThis unit may attack units in either arena.",
  unique: true,
  id: "0770708432",
  rarity: "rare",
  aspects: ["command", "cunning", "heroism"],
  traits: ["rebel", "vehicle", "fighter"],
  arena: "space",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 37,
  },
  setCodes: [
    {
      set: "ASH",
      number: 37,
    },
  ],
  internalName: "red-leader#strike-the-reactor",
  cardType: "unit",
  canonicalId: "red-leader#strike-the-reactor",
  slug: "red-leader-strike-the-reactor",
  name: "Red Leader",
  printings: [
    {
      id: "ASH_037",
      artId: "51867",
      setCode: "ASH",
      collectorNumber: "37",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//08010037_EN_Red_Leader_52f7f80671.png",
    },
    {
      id: "5113177155",
      artId: "swu-db:5113177155",
      setCode: "ASH",
      collectorNumber: "301",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/301.png",
    },
    {
      id: "5193382396",
      artId: "swu-db:5193382396",
      setCode: "ASH",
      collectorNumber: "539",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/539.png",
    },
    {
      id: "6183178562",
      artId: "swu-db:6183178562",
      setCode: "ASH",
      collectorNumber: "865",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/865.png",
    },
    {
      id: "7314710304",
      artId: "swu-db:7314710304",
      setCode: "ASH",
      collectorNumber: "818",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/818.png",
    },
    {
      id: "9617317703",
      artId: "swu-db:9617317703",
      setCode: "ASH",
      collectorNumber: "912",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/912.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "constant",
      text: "This unit may attack units in either arena.",
      effects: [{ type: "unitRule", target: { type: "self" }, rule: "bothArenas" }],
    },
  ],
} satisfies SwuUnitCard;

export default swuRedLeaderStrikeTheReactor;
