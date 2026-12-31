//
// Iron Piston, Overdrive (ac-ac7-011) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/iron-piston-overdrive.generated.ts";

export const IronPistonOverdrive = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Diminish one card.",
      trigger: {
        event: "defeated",
      },
      effects: [
        {
          type: "diminish",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});
