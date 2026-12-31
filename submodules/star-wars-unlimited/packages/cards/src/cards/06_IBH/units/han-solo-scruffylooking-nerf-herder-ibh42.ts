// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_IC27/units/han-solo-scruffylooking-nerf-herder.ts";

export const swuHanSoloScruffylookingNerfHerder = {
  title: "Han Solo",
  subtitle: "Scruffy-Looking Nerf Herder",
  cost: 6,
  hp: 6,
  power: 4,
  text: "Raid 2 (This unit gets +2/+0 while attacking.)\nOn Attack:The defender gets -2/-0 for this attack.",
  unique: true,
  id: "3504602511",
  rarity: "special",
  aspects: ["cunning", "heroism"],
  traits: ["rebel"],
  arena: "ground",
  keywords: ["raid"],
  types: ["unit"],
  setId: {
    set: "IBH",
    number: 42,
  },
  setCodes: [
    {
      set: "IBH",
      number: 42,
    },
  ],
  internalName: "han-solo#scruffylooking-nerf-herder",
  cardType: "unit",
  canonicalId: "han-solo#scruffylooking-nerf-herder",
  slug: "han-solo-scruffylooking-nerf-herder",
  name: "Han Solo",
  printings: [
    {
      id: "IBH_042",
      artId: "39040",
      setCode: "IBH",
      collectorNumber: "42",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com//I01010042_EN_Han_Solo_327b99cb2c.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, [
    "Raid",
    "On Attack:The defender gets -2/-0 for this attack.",
  ]),
} satisfies SwuUnitCard;

export default swuHanSoloScruffylookingNerfHerder;
