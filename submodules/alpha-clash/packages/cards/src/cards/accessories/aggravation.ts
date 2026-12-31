import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/aggravation.generated.ts";
const attacker = { type: "card", zones: ["clash"], cardTypes: ["clash"], attacking: true } as const;
export const Aggravation = defineCard(acPrintedCard, {
  effects: [
    { type: "addCounters", target: attacker, counter: "bounty", amount: 1 },
    {
      type: "modifyStats",
      target: attacker,
      attack: { type: "targetCounters", counter: "bounty", times: -2 },
      duration: "endOfClash",
    },
  ],
});
