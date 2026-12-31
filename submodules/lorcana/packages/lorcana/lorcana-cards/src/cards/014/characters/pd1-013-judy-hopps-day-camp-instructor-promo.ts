import type { CharacterCard } from "@tcg/lorcana-types";
import { judyHoppsDayCampInstructorPD1PromoI18n } from "./pd1-013-judy-hopps-day-camp-instructor-promo.i18n";

import { support } from "../../../helpers/abilities";

export const judyHoppsDayCampInstructorPD1Promo: CharacterCard = {
  id: "cDW",
  canonicalId: "ci_dyQ",
  slug: "lorcana-ci_dyQ",
  printings: [
    {
      id: "set14-pd1-013-promo",
      artId: "ci_dyQ-promo",
      setCode: "set14",
      collectorNumber: "13",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set14-154"],
  cardType: "character",
  name: "Judy Hopps",
  version: "Day Camp Instructor",
  inkType: ["sapphire"],
  franchise: "Zootropolis",
  set: "014",
  cardNumber: 13,
  rarity: "special",
  specialRarity: "promo",
  cost: 2,
  strength: 2,
  willpower: 2,
  lore: 1,
  inkable: false,
  externalIds: {
    lorcast: "crd_c88e409716e8466b8850451676e23c0c",
    tcgPlayer: "722504",
  },
  text: [
    {
      title: "Support",
    },
    {
      title: "LEND A PAW",
      description:
        "When you play this character, if you played another character this turn, you may put the top card of your deck into your inkwell facedown and exerted.",
    },
  ],
  classifications: ["Storyborn", "Hero", "Detective"],
  abilities: [
    support,
    {
      id: "judy-daycamp-1",
      name: "LEND A PAW",
      type: "triggered",
      text: "LEND A PAW When you play this character, if you played another character this turn, you may put the top card of your deck into your inkwell facedown and exerted.",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      condition: {
        type: "turn-metric",
        metric: "played-character-with-classification",
        comparison: {
          operator: "gte",
          value: 1,
        },
        excludeSource: true,
      },
      effect: {
        type: "optional",
        chooser: "CONTROLLER",
        effect: {
          type: "put-into-inkwell",
          source: "top-of-deck",
          target: "CONTROLLER",
          exerted: true,
          facedown: true,
        },
      },
    },
  ],
  i18n: judyHoppsDayCampInstructorPD1PromoI18n,
};
