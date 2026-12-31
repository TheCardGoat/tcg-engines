// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuMarroksFiendFighterFormidablePursuer = {
  title: "Marrok's Fiend Fighter",
  subtitle: "Formidable Pursuer",
  cost: 3,
  hp: 2,
  power: 3,
  text: "Support\nOverwhelm\nThis unit gets +2/+0 while attacking a damaged unit.",
  unique: true,
  id: "2817799723",
  rarity: "uncommon",
  aspects: ["villainy"],
  traits: ["vehicle", "fighter"],
  arena: "space",
  keywords: ["support", "overwhelm"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 241,
  },
  setCodes: [
    {
      set: "ASH",
      number: 241,
    },
  ],
  internalName: "marroks-fiend-fighter#formidable-pursuer",
  cardType: "unit",
  canonicalId: "marroks-fiend-fighter#formidable-pursuer",
  slug: "marroks-fiend-fighter-formidable-pursuer",
  name: "Marrok's Fiend Fighter",
  printings: [
    {
      id: "ASH_241",
      artId: "52884",
      setCode: "ASH",
      collectorNumber: "241",
      rarity: "uncommon",
      imageUrl:
        "https://cdn.starwarsunlimited.com//08010241_EN_Marrok_s_Fiend_Fighter_e024e533ec.png",
    },
    {
      id: "2525931340",
      artId: "swu-db:2525931340",
      setCode: "ASH",
      collectorNumber: "743",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/743.png",
    },
    {
      id: "9252101971",
      artId: "swu-db:9252101971",
      setCode: "ASH",
      collectorNumber: "505",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/505.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    { kind: "keyword", keyword: "overwhelm", text: "Overwhelm" },
    {
      kind: "constant",
      text: "This unit gets +2/+0 while attacking a damaged unit.",
      conditions: [{ type: "sourceIsAttacking" }, { type: "attackDefender", damaged: true }],
      effects: [{ type: "modifyStats", target: { type: "self" }, power: 2, hp: 0 }],
    },
  ],
} satisfies SwuUnitCard;

export default swuMarroksFiendFighterFormidablePursuer;
