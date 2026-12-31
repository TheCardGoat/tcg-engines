import type { CharacterCard } from "@tcg/lorcana-types";
import { tinkerBellCuriousFairyEpicI18n } from "./209-tinker-bell-curious-fairy-epic.i18n";

export const tinkerBellCuriousFairyEpic: CharacterCard = {
  id: "LTM",
  canonicalId: "ci_jhs",
  slug: "lorcana-ci_jhs",
  printings: [
    {
      id: "set14-209-epic",
      artId: "ci_jhs-epic",
      setCode: "set14",
      collectorNumber: "209",
      rarity: "epic",
      imageUrl: "",
    },
  ],
  reprints: ["set14-045"],
  cardType: "character",
  name: "Tinker Bell",
  version: "Curious Fairy",
  inkType: ["amethyst"],
  franchise: "Peter Pan",
  set: "014",
  cardNumber: 209,
  rarity: "epic",
  specialRarity: "epic",
  cost: 1,
  strength: 0,
  willpower: 4,
  lore: 1,
  inkable: true,
  vanilla: true,
  externalIds: {
    lorcast: "crd_b6223f3b5919418fa0552be0f42207ea",
    tcgPlayer: "722395",
  },
  classifications: ["Storyborn", "Ally", "Fairy"],
  i18n: tinkerBellCuriousFairyEpicI18n,
};
