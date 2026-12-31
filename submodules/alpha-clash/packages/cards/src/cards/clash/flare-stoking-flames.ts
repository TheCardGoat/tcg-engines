//
// Flare, Stoking Flames (ac-ac3-120) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/flare-stoking-flames.generated.ts";

import { NOVA_TOKEN } from "../../authoring/tokens.ts";
export const FlareStokingFlames = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Create one red Nova Relic Token.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "createTokens",
          token: NOVA_TOKEN,
          amount: 1,
        },
      ],
    },
  ],
});
