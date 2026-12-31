// Reviewed against the printed faces and the card-specific rulings.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuTechSourceOfInsight = {
  title: "Tech",
  subtitle: "Source of Insight",
  cost: 3,
  hp: 5,
  power: 2,
  text: "Each friendly resource gains Smuggle. The gained Smuggle cost is that card's cost plus 2 resources and its aspect icons.\nSmuggle [4 resources Heroism]",
  unique: true,
  rules:
    "Abilities that refer to a card’s cost always refer to its printed cost, regardless of modifiers.\n",
  id: "3881257511",
  rarity: "rare",
  aspects: ["heroism"],
  traits: ["fringe", "clone"],
  arena: "ground",
  keywords: ["smuggle"],
  types: ["unit"],
  setId: {
    set: "SHD",
    number: 248,
  },
  setCodes: [
    {
      set: "SHD",
      number: 248,
    },
  ],
  internalName: "tech#source-of-insight",
  cardType: "unit",
  canonicalId: "tech#source-of-insight",
  slug: "tech-source-of-insight",
  name: "Tech",
  printings: [
    {
      id: "SHD_248",
      artId: "6526",
      setCode: "SHD",
      collectorNumber: "248",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//0201248_EN_Tech_f2a233c15e.png",
    },
    {
      id: "7747911072",
      artId: "6526",
      setCode: "SHD",
      collectorNumber: "248",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//0231248_EN_Tech_f995d6220b.png",
    },
    {
      id: "0062552374",
      artId: "6526",
      setCode: "SHD",
      collectorNumber: "510",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//0202510_EN_Tech_2b77063171.png",
    },
    {
      id: "5496076244",
      artId: "6526",
      setCode: "SHD",
      collectorNumber: "510",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//0232510_EN_Tech_da1e5aeefd.png",
    },
  ],
  abilities: [
    { kind: "keyword", text: "Smuggle [4 resources Heroism]", keyword: "smuggle" },
    {
      kind: "constant",
      text: "Each friendly resource gains Smuggle. The gained Smuggle cost is that card's cost plus 2 resources and its aspect icons.",
      effects: [
        {
          type: "gainKeyword",
          target: { type: "card", controller: "friendly", zones: ["resource"] },
          keyword: "smuggle",
          smuggleSurcharge: 2,
        },
      ],
    },
  ],
} satisfies SwuUnitCard;

export default swuTechSourceOfInsight;
