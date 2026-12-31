import type { ActionCard } from "@tcg/lorcana-types";
import { everyoneKnowsJuanitaRPHChallengeI18n } from "./rph-001-everyone-knows-juanita-challenge.i18n";

export const everyoneKnowsJuanitaRPHChallenge: ActionCard = {
  id: "fXh",
  canonicalId: "ci_nOm",
  slug: "lorcana-ci_nOm",
  printings: [
    {
      id: "set14-rph-001-challenge",
      artId: "ci_nOm-challenge",
      setCode: "set14",
      collectorNumber: "1",
      rarity: "challenge",
      imageUrl: "",
    },
  ],
  reprints: ["set14-060"],
  cardType: "action",
  name: "Everyone Knows Juanita",
  inkType: ["amethyst"],
  franchise: "Coco",
  set: "014",
  cardNumber: 1,
  rarity: "special",
  specialRarity: "challenge",
  cost: 5,
  inkable: false,
  externalIds: {
    lorcast: "crd_7799029b28da4f72b7755e36a9f8c3a6",
    tcgPlayer: "722410",
  },
  text: "Draw 2 cards. If you have 10 or more cards in your discard, draw 3 cards instead.",
  actionSubtype: "song",
  abilities: [
    {
      type: "action",
      text: "Draw 2 cards. If you have 10 or more cards in your discard, draw 3 cards instead.",
      effect: {
        type: "conditional",
        condition: {
          type: "resource-count",
          what: "cards-in-discard",
          controller: "you",
          comparison: "greater-or-equal",
          value: 10,
        },
        then: {
          type: "draw",
          amount: 3,
          target: "CONTROLLER",
        },
        else: {
          type: "draw",
          amount: 2,
          target: "CONTROLLER",
        },
      },
    },
  ],
  i18n: everyoneKnowsJuanitaRPHChallengeI18n,
};
