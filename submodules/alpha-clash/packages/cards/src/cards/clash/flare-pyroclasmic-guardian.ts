//
// Flare, Pyroclasmic Guardian (ac-ac4-124) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/flare-pyroclasmic-guardian.generated.ts";

import { NOVA_TOKEN } from "../../authoring/tokens.ts";
export const FlarePyroclasmicGuardian = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When this card deals clash damage to an opponent's Contender, create one red Nova Relic Accessory token.",
      trigger: {
        event: "dealtClashDamageToContender",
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
