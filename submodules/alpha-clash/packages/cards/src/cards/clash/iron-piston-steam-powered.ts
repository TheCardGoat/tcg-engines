//
// Iron Piston, Steam Powered (ac-ac6-017) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/iron-piston-steam-powered.generated.ts";

export const IronPistonSteamPowered = defineCard(acPrintedCard, {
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
