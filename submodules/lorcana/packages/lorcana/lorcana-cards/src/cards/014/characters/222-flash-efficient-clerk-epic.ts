import type { CharacterCard } from "@tcg/lorcana-types";
import { flashEfficientClerkEpicI18n } from "./222-flash-efficient-clerk-epic.i18n";

import { resist } from "../../../helpers/abilities/resist";

export const flashEfficientClerkEpic: CharacterCard = {
  id: "FoM",
  canonicalId: "ci_Kk7",
  slug: "lorcana-ci_Kk7",
  printings: [
    {
      id: "set14-222-epic",
      artId: "ci_Kk7-epic",
      setCode: "set14",
      collectorNumber: "222",
      rarity: "epic",
      imageUrl: "",
    },
  ],
  reprints: ["set14-171"],
  cardType: "character",
  name: "Flash",
  version: "Efficient Clerk",
  inkType: ["steel"],
  franchise: "Zootropolis",
  set: "014",
  cardNumber: 222,
  rarity: "epic",
  specialRarity: "epic",
  cost: 2,
  strength: 3,
  willpower: 2,
  lore: 2,
  inkable: false,
  externalIds: {
    lorcast: "crd_9c9c93aa9ff74b5087878c605929edaf",
    tcgPlayer: "722521",
  },
  text: [
    {
      title: "Resist +1",
    },
    {
      title: "TAKE... YOUR... TIME",
      description: "All characters lose Rush and can't gain Rush.",
    },
  ],
  classifications: ["Storyborn", "Ally"],
  abilities: [
    resist(1),
    {
      id: "Kk7-2",
      name: "Take... Your... Time",
      type: "static",
      text: "Take... Your... Time All characters lose Rush and can't gain Rush.",
      effect: {
        type: "lose-keyword",
        keyword: "Rush",
        cannotGain: true,
        target: "ALL_CHARACTERS",
      },
    },
  ],
  i18n: flashEfficientClerkEpicI18n,
};
