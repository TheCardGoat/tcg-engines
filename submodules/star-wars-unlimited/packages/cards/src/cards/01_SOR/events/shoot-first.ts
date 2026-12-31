// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/events/shoot-first.ts";

export const swuShootFirst = {
  title: "Shoot First",
  cost: 1,
  text: "Attack with a unit. It gets +1/+0 for this attack and deals its combat damage before the defender. (If the defender is defeated, it deals no combat damage.)",
  unique: false,
  rules:
    "You must attack with a unit, if able. Units must be ready in order to attack.\n“Combat damage” is only the damage dealt during the “deal combat damage” step of an attack.\nIf the defender is defeated by the attacked, it does not deal combat damage back. If it survives and has Grit, it deals bonus damage from Grit when dealing combat damage back.\n",
  id: "8297630396",
  rarity: "uncommon",
  aspects: ["cunning"],
  traits: ["trick"],
  types: ["event"],
  setId: {
    set: "SOR",
    number: 217,
  },
  setCodes: [
    {
      set: "SOR",
      number: 217,
    },
  ],
  internalName: "shoot-first",
  cardType: "event",
  canonicalId: "shoot-first",
  slug: "shoot-first",
  name: "Shoot First",
  printings: [
    {
      id: "SOR_217",
      artId: "135",
      setCode: "SOR",
      collectorNumber: "217",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com/SWH_01_217_Shoot_First_e46216b8dd.png",
    },
    {
      id: "3035373282",
      artId: "135",
      setCode: "SOR",
      collectorNumber: "217",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0131217en_Shoot_First_Foil_e73dff1a1a.png",
    },
    {
      id: "6011927073",
      artId: "135",
      setCode: "SOR",
      collectorNumber: "479",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0132479en_Shoot_First_HYP_Foil_7ff12f0a66.png",
    },
    {
      id: "2770743102",
      artId: "swu-db:2770743102",
      setCode: "SOR",
      collectorNumber: "479",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/SOR/479.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuShootFirst;
