//
// Genesis, Steadfast Fighter (ac-ac4-097) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/genesis-steadfast-fighter.generated.ts";

export const GenesisSteadfastFighter = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Obstruct: If you have six or more cards in your Resource Zone, this card can't be dealt clash damage this Clash.",
      trigger: { event: "obstructDeclared" },
      condition: { type: "isObstructor" },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "resourceCount",
            controller: "friendly",
            comparison: { operator: "gte", value: 6 },
          },
          then: [
            {
              type: "grantProtection",
              target: { type: "self" },
              damageType: "clash",
              duration: "endOfClash",
            },
          ],
        },
      ],
    },
  ],
});
