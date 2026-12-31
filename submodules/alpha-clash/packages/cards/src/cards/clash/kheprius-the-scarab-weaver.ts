//
// Kheprius, the Scarab Weaver (ac-ac6-118) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kheprius-the-scarab-weaver.generated.ts";

export const KhepriusTheScarabWeaver = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Obstruct: If the attacking Clash card has a counter you control on it, this card gets +1/+1 until the end of the clash.",
      trigger: { event: "obstructDeclared" },
      condition: { type: "isObstructor" },
      effects: [
        {
          type: "conditional",
          // Counters carry no controller, so any Counter satisfies "a
          // counter you control on it".
          condition: { type: "eventCardHasCounter" },
          then: [
            {
              type: "modifyStats",
              target: { type: "self" },
              attack: 1,
              defense: 1,
              duration: "endOfClash",
            },
          ],
        },
      ],
    },
  ],
});
