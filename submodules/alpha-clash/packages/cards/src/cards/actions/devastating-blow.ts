import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/devastating-blow.generated.ts";

const opponent = {
  type: "declared",
  index: 0,
  selector: { type: "player", controller: "opponent" },
} as const;
const weakClash = {
  type: "declared",
  index: 1,
  optional: true,
  selector: { type: "card", cardTypes: ["clash"], zones: ["clash"], attackAtMost: 1 },
} as const;

export const DevastatingBlow = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: {
        type: "allOf",
        conditions: [
          { type: "targetIsLegal", target: opponent },
          { type: "targetIsLegal", target: weakClash, allowOmitted: true },
        ],
      },
      then: [
        {
          type: "modifyStats",
          target: {
            type: "playerCards",
            player: opponent,
            selector: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
          },
          attack: -2,
          defense: 0,
          duration: "endOfTurn",
        },
        {
          type: "conditional",
          condition: { type: "targetIsLegal", target: weakClash },
          then: [
            {
              type: "optional",
              prompt: "Send the declared Clash card to its owner's Oblivion?",
              effects: [{ type: "sendToOblivion", target: weakClash }],
            },
          ],
        },
      ],
    },
  ],
});
