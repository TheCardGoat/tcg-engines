// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/clan-wren-rescuer.ts";

export const swuClanWrenRescuer = {
  title: "Clan Wren Rescuer",
  cost: 2,
  hp: 2,
  power: 1,
  text: "When Played: Give an Experience token to a unit.",
  unique: false,
  id: "0282219568",
  rarity: "common",
  aspects: ["heroism", "vigilance"],
  traits: ["mandalorian", "trooper"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "SHD",
    number: 40,
  },
  setCodes: [
    {
      set: "SHD",
      number: 40,
    },
  ],
  internalName: "clan-wren-rescuer",
  cardType: "unit",
  canonicalId: "clan-wren-rescuer",
  slug: "clan-wren-rescuer",
  name: "Clan Wren Rescuer",
  printings: [
    {
      id: "SHD_040",
      artId: "5536",
      setCode: "SHD",
      collectorNumber: "40",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0201040_EN_Clan_Wren_Rescuer_686414bfef.png",
    },
    {
      id: "5597644091",
      artId: "5536",
      setCode: "SHD",
      collectorNumber: "40",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0231040_EN_Clan_Wren_Rescuer_eae977db44.png",
    },
    {
      id: "1296534133",
      artId: "5536",
      setCode: "SHD",
      collectorNumber: "316",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0202316_EN_Clan_Wren_Rescuer_a60fbe14bd.png",
    },
    {
      id: "9546689072",
      artId: "5536",
      setCode: "SHD",
      collectorNumber: "316",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0232316_EN_Clan_Wren_Rescuer_7239db6591.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuClanWrenRescuer;
