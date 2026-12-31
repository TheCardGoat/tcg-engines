//
// Kilimanjaro, the Primordial (ac-ac7-012) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kilimanjaro-the-primordial.generated.ts";

export const KilimanjaroThePrimordial = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: If you discarded any cards this turn, this gets +1/+0 until end of turn.",
      trigger: { event: "attackDeclared" },
      condition: { type: "isAttacker" },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "discardCount",
            controller: "friendly",
            comparison: { operator: "gte", value: 1 },
          },
          then: [
            {
              type: "modifyStats",
              target: { type: "self" },
              attack: 1,
              defense: 0,
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "Magnitude 10: Trigger - Attack: This cannot be obstructed by cards with an initial attack of three or less.",
      condition: { type: "magnitudeAtLeast", value: 10 },
      obstructionGuard: {
        target: { type: "self" },
        attackerAttackAtMost: 3,
      },
    },
  ],
});
