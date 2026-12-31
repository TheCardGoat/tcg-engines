//
// Clarity, Omniscient Duelist (ac-ac3-065) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-omniscient-duelist.generated.ts";

export const ClarityOmniscientDuelist = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If this card has a Weapon attached, foretell one card. (Look at the top card of your deck. You may put that card on the bottom of your deck.)",
      trigger: { event: "attackDeclared" },
      condition: {
        type: "allOf",
        conditions: [{ type: "isAttacker" }, { type: "hasAttachedWeapon" }],
      },
      effects: [{ type: "foretell", amount: 1 }],
    },
  ],
});
