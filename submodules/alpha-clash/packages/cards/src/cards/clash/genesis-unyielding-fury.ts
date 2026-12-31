//
// Genesis, Unyielding Fury (ac-ac6-151) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/genesis-unyielding-fury.generated.ts";

export const GenesisUnyieldingFury = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If the Portal is open, this card gets Breakthrough until the end of the clash.",
      trigger: {
        event: "attackDeclared",
      },
      condition: {
        type: "isAttacker",
      },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "portal",
            open: true,
          },
          then: [
            {
              type: "gainKeyword",
              target: {
                type: "self",
              },
              keyword: "breakthrough",
              duration: "endOfClash",
            },
          ],
        },
      ],
    },
  ],
});
