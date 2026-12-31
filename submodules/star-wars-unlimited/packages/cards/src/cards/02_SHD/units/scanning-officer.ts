// Reviewed against the printed faces and the card-specific rulings.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuScanningOfficer = {
  title: "Scanning Officer",
  cost: 2,
  hp: 3,
  power: 2,
  text: "When Played: Reveal 3 enemy resources. Defeat each resource with the Smuggle keyword revealed this way. For each resource defeated this way, its controller puts the top card of their deck into play as a resource.",
  unique: false,
  rules:
    "New resources enter play exhausted, regardless of whether the defeated resource was ready.\nScanning Officer defeats any cards with Smuggle, including resources that have gained Smuggle due to another card’s effect.\nA card put into play as a resource enters play exhausted.\n",
  id: "0505904136",
  rarity: "uncommon",
  aspects: ["command"],
  traits: ["imperial", "official"],
  arena: "ground",
  keywords: [],
  types: ["unit"],
  setId: {
    set: "SHD",
    number: 114,
  },
  setCodes: [
    {
      set: "SHD",
      number: 114,
    },
  ],
  internalName: "scanning-officer",
  cardType: "unit",
  canonicalId: "scanning-officer",
  slug: "scanning-officer",
  name: "Scanning Officer",
  printings: [
    {
      id: "SHD_114",
      artId: "5881",
      setCode: "SHD",
      collectorNumber: "114",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0201114_EN_Scanning_Officer_94addd5bb6.png",
    },
    {
      id: "3033664590",
      artId: "5881",
      setCode: "SHD",
      collectorNumber: "114",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0231114_EN_Scanning_Officer_b5bc012dc3.png",
    },
    {
      id: "0461186088",
      artId: "5881",
      setCode: "SHD",
      collectorNumber: "383",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0232383_EN_Scanning_Officer_2762ab3768.png",
    },
    {
      id: "6255954267",
      artId: "5881",
      setCode: "SHD",
      collectorNumber: "383",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0202383_EN_Scanning_Officer_9cb74b6149.png",
    },
  ],
  abilities: [
    {
      kind: "triggered",
      text: "When Played: Reveal 3 enemy resources. Defeat each resource with the Smuggle keyword revealed this way. For each resource defeated this way, its controller puts the top card of their deck into play as a resource.",
      trigger: { event: "played" },
      effects: [{ type: "scanResources", amount: 3 }],
    },
  ],
} satisfies SwuUnitCard;

export default swuScanningOfficer;
