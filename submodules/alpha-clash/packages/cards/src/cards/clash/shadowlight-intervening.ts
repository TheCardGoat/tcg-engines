//
// Shadowlight, Intervening (ac-ac4-071) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowlight-intervening.generated.ts";

export const ShadowlightIntervening = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Counter - Play: Engage this card and return it to hand. Target friendly Shadowlight Clash cannot take non-clash damage until turn end.",
      counter: "play",
      effects: [
        {
          type: "engage",
          target: {
            type: "self",
          },
        },
        {
          type: "returnToHand",
          target: { type: "self" },
        },
        {
          type: "grantProtection",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            nameIncludes: "Shadowlight",
            zones: ["clash"],
            chosen: true,
          },
          damageType: "non-clash",
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
