//
// Sinai, Biotech Guardian (ac-ac6-153) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sinai-biotech-guardian.generated.ts";

export const SinaiBiotechGuardian = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "This card gets +0/+2 until end of turn.",
      trigger: {
        event: "obstructDeclared",
      },
      condition: { type: "isObstructor" },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "self",
          },
          attack: 0,
          defense: 2,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
