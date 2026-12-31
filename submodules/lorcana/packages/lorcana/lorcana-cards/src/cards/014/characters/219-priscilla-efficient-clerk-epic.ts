import type { CharacterCard } from "@tcg/lorcana-types";
import { priscillaEfficientClerkEpicI18n } from "./219-priscilla-efficient-clerk-epic.i18n";

export const priscillaEfficientClerkEpic: CharacterCard = {
  id: "ZUQ",
  canonicalId: "ci_3j6",
  slug: "lorcana-ci_3j6",
  printings: [
    {
      id: "set14-219-epic",
      artId: "ci_3j6-epic",
      setCode: "set14",
      collectorNumber: "219",
      rarity: "epic",
      imageUrl: "",
    },
  ],
  reprints: ["set14-148"],
  cardType: "character",
  name: "Priscilla",
  version: "Efficient Clerk",
  inkType: ["sapphire"],
  franchise: "Zootropolis",
  set: "014",
  cardNumber: 219,
  rarity: "epic",
  specialRarity: "epic",
  cost: 3,
  strength: 0,
  willpower: 4,
  lore: 2,
  inkable: true,
  externalIds: {
    lorcast: "crd_7f648b0956ea47bb9d048ffdc2353925",
    tcgPlayer: "722498",
  },
  text: [
    {
      title: "NOT-SO-SECRET CRUSH",
      description: "This character enters play exerted.",
    },
    {
      title: "FILING SYSTEM",
      description:
        "Whenever this character quests, you may look at the top 2 cards of your deck. Put one into your hand and the other into your inkwell facedown and exerted.",
    },
  ],
  classifications: ["Storyborn", "Ally"],
  abilities: [
    {
      id: "priscilla-1",
      name: "Not-So-Secret Crush",
      type: "static",
      text: "Not-So-Secret Crush This character enters play exerted.",
      effect: {
        type: "restriction",
        restriction: "enters-play-exerted",
        target: "SELF",
      },
    },
    {
      id: "priscilla-2",
      name: "Filing System",
      type: "triggered",
      text: "Filing System Whenever this character quests, you may look at the top 2 cards of your deck. Put one into your hand and the other into your inkwell facedown and exerted.",
      trigger: {
        event: "quest",
        on: "SELF",
        timing: "whenever",
      },
      effect: {
        type: "optional",
        chooser: "CONTROLLER",
        effect: {
          type: "scry",
          amount: 2,
          target: "CONTROLLER",
          destinations: [
            {
              zone: "hand",
              min: 1,
              requiresLookedAtLeast: 1,
              max: 1,
            },
            {
              zone: "inkwell",
              min: 1,
              requiresLookedAtLeast: 2,
              max: 1,
              exerted: true,
              facedown: true,
            },
          ],
        },
      },
    },
  ],
  i18n: priscillaEfficientClerkEpicI18n,
};
