//
// Flare, Breaking Point (ac-ac3-115) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { NOVA_TOKEN_NAMES } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/flare-breaking-point.generated.ts";

export const FlareBreakingPoint = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Deal X damage to target Clash card you don't control, where X is equal to the number of Nova tokens you control.",
      trigger: {
        event: "defeated",
      },
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
          },
          amount: {
            type: "count",
            target: {
              type: "card",
              controller: "friendly",
              cardTypes: ["accessory"],
              exactNames: NOVA_TOKEN_NAMES,
              tokenOnly: true,
            },
          },
          damageType: "non-clash",
        },
      ],
    },
  ],
});
