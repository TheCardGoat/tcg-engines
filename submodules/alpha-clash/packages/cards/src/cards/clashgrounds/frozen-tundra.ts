//
// Frozen Tundra (ac-ac3-111) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/frozen-tundra.generated.ts";

import { NOVA_TOKEN } from "../../authoring/tokens.ts";
export const FrozenTundra = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Create two red Nova Relic Accessory tokens.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "createTokens",
          token: NOVA_TOKEN,
          amount: 2,
        },
      ],
    },
    {
      kind: "static",
      text: "[Alpha symbol] Clash cards with Flight get +1/+1.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["alpha"],
          keywords: ["flight"],
        },
        attack: 1,
        defense: 1,
      },
    },
  ],
});
