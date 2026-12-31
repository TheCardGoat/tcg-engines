//
// Flare, Final Effort (ac-ac2-103) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/flare-final-effort.generated.ts";

export const FlareFinalEffort = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Deal one damage to target Contender or Clash card.",
      trigger: {
        event: "victory",
      },
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["contender", "clash"],
            chosen: true,
          },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
  ],
});
