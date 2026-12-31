import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/entering-the-gambit.generated.ts";

const target = {
  type: "declared",
  index: 0,
  selector: { type: "player", controller: "any", chosen: true },
} as const;

export const EnteringTheGambit = defineCard(acPrintedCard, {
  effects: [
    { type: "diminish", controller: "friendly", target, amount: 2 },
    {
      type: "revealTop",
      controller: "friendly",
      target,
      count: 1,
      pick: {
        target: { type: "card", cardTypes: ["clash"], affiliations: ["harbinger"], costAtMost: 4 },
        destination: "clash",
        enterEngaged: true,
      },
      remainder: "topOfDeck",
    },
  ],
});
