import type { CharacterCard } from "@tcg/lorcana-types";
import { danteEnthusiasticStrayEpicI18n } from "./208-dante-enthusiastic-stray-epic.i18n";

export const danteEnthusiasticStrayEpic: CharacterCard = {
  id: "Yj6",
  canonicalId: "ci_3tB",
  slug: "lorcana-ci_3tB",
  printings: [
    {
      id: "set14-208-epic",
      artId: "ci_3tB-epic",
      setCode: "set14",
      collectorNumber: "208",
      rarity: "epic",
      imageUrl: "",
    },
  ],
  reprints: ["set14-043"],
  cardType: "character",
  name: "Dante",
  version: "Enthusiastic Stray",
  inkType: ["amethyst"],
  franchise: "Coco",
  set: "014",
  cardNumber: 208,
  rarity: "epic",
  specialRarity: "epic",
  cost: 2,
  strength: 2,
  willpower: 2,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_a1ffacd860fd4d8ab7061ee3d4871e48",
    tcgPlayer: "722393",
  },
  text: [
    {
      title: "ANYTHING FOR YOU",
      description:
        "When you play this character, chosen character gains Challenger +2 this turn. (They get +2 {S} while challenging.)",
    },
  ],
  classifications: ["Storyborn", "Ally"],
  abilities: [
    {
      id: "3tB-1",
      name: "Anything for You",
      type: "triggered",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      effect: {
        type: "gain-keyword",
        keyword: "Challenger",
        value: 2,
        duration: "this-turn",
        target: "CHOSEN_CHARACTER",
      },
      text: "Anything for You When you play this character, chosen character gains Challenger +2 this turn. (They get +2 {S} while challenging.)",
    },
  ],
  i18n: danteEnthusiasticStrayEpicI18n,
};
