import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/momentum-shift.generated.ts";
const target = { type: "card", controller: "any", chosen: true } as const;
export const MomentumShift = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["alpha"] }],
  effects: [
    { type: "modifyStats", defense: 1, duration: "endOfClash", target },
    { type: "gainKeyword", keyword: "breakthrough", duration: "endOfClash", target },
    {
      type: "grantAbility",
      target,
      duration: "endOfClash",
      ability: {
        kind: "triggered",
        text: "Trigger - Challenge: Draw a card.",
        trigger: { event: "dealtClashDamageToContender" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    },
  ],
});
