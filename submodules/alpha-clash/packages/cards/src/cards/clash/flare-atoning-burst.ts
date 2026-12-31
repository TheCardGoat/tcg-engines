//
// Flare, Atoning Burst (ac-ac3-114) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { NOVA_TOKEN_NAMES } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/flare-atoning-burst.generated.ts";

export const FlareAtoningBurst = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may send one Nova token you control to Oblivion. If you do, draw one card.",
      trigger: {
        event: "attackDeclared",
      },
      condition: {
        type: "isAttacker",
      },
      optional: true,
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            exactNames: NOVA_TOKEN_NAMES,
            tokenOnly: true,
            limit: 1,
          },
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
