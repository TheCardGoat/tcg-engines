// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/events/desperate-attack.ts";

export const swuDesperateAttack = {
  title: "Desperate Attack",
  cost: 1,
  text: "Attack with a damaged unit. It gets +2/+0 for this attack.",
  unique: false,
  rules: "You must attack with a damaged unit, if able. Units must be ready in order to attack.\n",
  id: "6962053552",
  rarity: "common",
  aspects: ["aggression"],
  traits: ["tactic"],
  types: ["event"],
  setId: {
    set: "SHD",
    number: 179,
  },
  setCodes: [
    {
      set: "SHD",
      number: 179,
    },
  ],
  internalName: "desperate-attack",
  cardType: "event",
  canonicalId: "desperate-attack",
  slug: "desperate-attack",
  name: "Desperate Attack",
  printings: [
    {
      id: "SHD_179",
      artId: "6196",
      setCode: "SHD",
      collectorNumber: "179",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0201179_EN_Desperate_Attack_2c444d04d1.png",
    },
    {
      id: "8201871080",
      artId: "6196",
      setCode: "SHD",
      collectorNumber: "179",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0231179_EN_Desperate_Attack_0fa929652f.png",
    },
    {
      id: "4039686310",
      artId: "6196",
      setCode: "SHD",
      collectorNumber: "448",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0232448_EN_Desperate_Attack_92a1b03b5f.png",
    },
    {
      id: "8223351680",
      artId: "6196",
      setCode: "SHD",
      collectorNumber: "448",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0202448_EN_Desperate_Attack_92b17cd9f1.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuDesperateAttack;
