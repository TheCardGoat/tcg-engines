//
// LINN, Locked In (ac-tp1-021) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/linn-locked-in.generated.ts";

export const LinnLockedIn = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: If this card is attacking a card with a Bounty Counter on it, this card gets +1/+0 and Superspeed.",
      trigger: { event: "attackDeclared" },
      condition: { type: "isAttacker" },
      effects: [
        {
          type: "conditional",
          condition: { type: "clashTargetHasCounter", counter: "bounty" },
          then: [
            {
              type: "modifyStats",
              target: { type: "self" },
              attack: 1,
              defense: 0,
              duration: "endOfTurn",
            },
            {
              type: "gainKeyword",
              target: { type: "self" },
              keyword: "superspeed",
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
  ],
});
