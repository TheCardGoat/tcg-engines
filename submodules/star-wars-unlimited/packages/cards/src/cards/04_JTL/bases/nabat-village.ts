// Authored opening rules. Printing metadata is maintained by tools/import-card-data.
import type { SwuBaseCard } from "@tcg/star-wars-unlimited-types";

export const swuNabatVillage = {
  title: "Nabat Village",
  hp: 27,
  text: "Draw 3 more cards in your starting hand. You can't take a mulligan.\nWhen the first action phase starts: Put 3 cards from your hand on the bottom of your deck in any order.",
  unique: false,
  rules:
    "Nabat Village's triggered ability is resolved at the start of the first action phase, after setup but before the player with initiative has taken their first action.\n",
  id: "9586661707",
  rarity: "rare",
  aspects: ["cunning"],
  traits: ["ryloth"],
  types: ["base"],
  setId: {
    set: "JTL",
    number: 28,
  },
  setCodes: [
    {
      set: "JTL",
      number: 28,
    },
  ],
  internalName: "nabat-village",
  cardType: "base",
  canonicalId: "nabat-village",
  slug: "nabat-village",
  name: "Nabat Village",
  printings: [
    {
      id: "JTL_028",
      artId: "19611",
      setCode: "JTL",
      collectorNumber: "28",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//04010028_EN_Nabat_Village_Base_ccd5ce8771.png",
    },
    {
      id: "2069847018",
      artId: "19611",
      setCode: "JTL",
      collectorNumber: "290",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//04020290_EN_Nabat_Village_Base_a9ce26189d.png",
    },
    {
      id: "9787570269",
      artId: "19611",
      setCode: "JTL",
      collectorNumber: "528",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//04310528_EN_Nabat_Village_Base_ab0ae32ecd.png",
    },
    {
      id: "6648500350",
      artId: "19611",
      setCode: "JTL",
      collectorNumber: "764",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//04320764_EN_Nabat_Village_Base_327f052e01.png",
    },
  ],
  abilities: [
    {
      kind: "constant",
      text: "Draw 3 more cards in your starting hand. You can't take a mulligan.",
      effects: [{ type: "drawAdjustment", moment: "opening", amount: 3, noMulligan: true }],
    },
    {
      kind: "triggered",
      trigger: { event: "actionStarts" },
      conditions: [{ type: "firstRound" }],
      text: "When the first action phase starts: Put 3 cards from your hand on the bottom of your deck in any order.",
      effects: [
        {
          type: "selectCards",
          from: { type: "card", zones: ["hand"], controller: "friendly" },
          max: 3,
          required: true,
          result: { type: "bottom" },
        },
      ],
    },
  ],
} satisfies SwuBaseCard;

export default swuNabatVillage;
