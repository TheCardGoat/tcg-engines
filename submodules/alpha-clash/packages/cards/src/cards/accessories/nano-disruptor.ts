import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/nano-disruptor.generated.ts";
const bounty = {
  type: "declared",
  index: 0,
  optional: true,
  selector: { type: "card", controller: "opponent", cardTypes: ["clash"], zones: ["clash"] },
} as const;
export const NanoDisruptor = defineCard(acPrintedCard, {
  responseCondition: {
    type: "answeredPlayCardType",
    cardType: "action",
    subtypes: ["clash-buff"],
    opponentOnly: true,
  },
  effects: [
    { type: "returnAnsweredToDeckTop" },
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target: bounty },
      then: [
        {
          type: "optional",
          prompt: "Put one Bounty Counter on the declared Clash card?",
          effects: [{ type: "addCounters", target: bounty, counter: "bounty", amount: 1 }],
        },
      ],
    },
  ],
});
