//
// Flare, Nova Radiator (ac-ac3-118) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/flare-nova-radiator.generated.ts";

import { NOVA_TOKEN } from "../../authoring/tokens.ts";
export const FlareNovaRadiator = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "You may pay RR. If you do, create one red Nova Relic Accessory token, then draw one card.",
      cost: {
        kind: "resources",
        cost: {
          total: 2,
          pips: {
            red: 2,
          },
        },
      },
      oncePerTurn: true,
      effects: [
        {
          type: "createTokens",
          token: NOVA_TOKEN,
          amount: 1,
        },
        {
          type: "draw",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});
