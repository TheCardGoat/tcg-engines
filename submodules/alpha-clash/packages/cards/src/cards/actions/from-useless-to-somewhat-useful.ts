import { defineCard } from "../../authoring/card.ts";
import { BADGE_TOKEN } from "../../authoring/tokens.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/from-useless-to-somewhat-useful.generated.ts";
export const FromUselessToSomewhatUseful = defineCard(acPrintedCard, {
  selfCostReduction: {
    optional: true,
    pips: {
      red: {
        type: "count",
        target: {
          type: "card",
          cardTypes: ["accessory"],
          zones: ["oblivion"],
          controller: "friendly",
        },
      },
    },
  },
  effects: [
    {
      type: "optional",
      prompt: "Reveal the top three cards of your deck?",
      effects: [
        { type: "revealTop", controller: "friendly", count: 3, remainder: "topOfDeck" },
        {
          type: "selectCards",
          target: {
            type: "card",
            cardTypes: ["clash"],
            affiliations: ["alpha-hunter"],
            zones: ["deck"],
            controller: "friendly",
          },
          fromTop: 3,
          moveRequirement: "clash",
          distinctNames: true,
          combinedCostAtMost: 3,
          min: 0,
          max: 2,
          then: [
            {
              type: "tutor",
              controller: "friendly",
              target: { type: "selected", zones: ["deck"] },
              destination: "clash",
            },
            { type: "createTokens", token: BADGE_TOKEN, amount: { type: "movedCount" } },
            {
              type: "modifyStats",
              target: { type: "selected", zones: ["clash"] },
              attack: { type: "createdTokenCount" },
              defense: { type: "createdTokenCount" },
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
    { type: "banish", target: { type: "self" } },
  ],
});
