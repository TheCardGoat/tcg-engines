// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUpgradeCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_IC27/upgrades/inspiring-mentor.ts";

export const swuInspiringMentor = {
  title: "Inspiring Mentor",
  cost: 2,
  text: "Attach to a non-Vehicle unit.\nAttached unit gains, “On Attack/When Defeated: Give an Experience token to another friendly unit.”",
  unique: false,
  upgradePower: 1,
  upgradeHp: 1,
  id: "6775521270",
  rarity: "rare",
  aspects: ["command", "heroism"],
  traits: ["innate"],
  types: ["upgrade"],
  setId: {
    set: "SHD",
    number: 104,
  },
  setCodes: [
    {
      set: "SHD",
      number: 104,
    },
  ],
  internalName: "inspiring-mentor",
  cardType: "upgrade",
  canonicalId: "inspiring-mentor",
  slug: "inspiring-mentor",
  name: "Inspiring Mentor",
  printings: [
    {
      id: "SHD_104",
      artId: "5836",
      setCode: "SHD",
      collectorNumber: "104",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//0201104_EN_Inspiring_Mentor_7b44deaca5.png",
    },
    {
      id: "0914614719",
      artId: "5836",
      setCode: "SHD",
      collectorNumber: "104",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//0231104_EN_Inspiring_Mentor_59397ca71f.png",
    },
    {
      id: "1273394245",
      artId: "5836",
      setCode: "SHD",
      collectorNumber: "373",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//0202373_EN_Inspiring_Mentor_d9d835ae36.png",
    },
    {
      id: "4700929756",
      artId: "5836",
      setCode: "SHD",
      collectorNumber: "373",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//0232373_EN_Inspiring_Mentor_efbeb971ca.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, [
    "Attach to a non-Vehicle unit.",
    "Attached unit gains, “On Attack/When Defeated: Give an Experience token to another friendly unit.”",
    "Attached unit gains, “On Attack/When Defeated: Give an Experience token to another friendly unit.”",
  ]),
} satisfies SwuUpgradeCard;

export default swuInspiringMentor;
