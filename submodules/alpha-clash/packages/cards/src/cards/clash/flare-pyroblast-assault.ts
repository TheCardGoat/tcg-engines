//
// Flare, Pyroblast Assault (ac-ac3-119) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/flare-pyroblast-assault.generated.ts";

export const FlarePyroblastAssault = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Whenever you play a red card, you may deal one damage to target Contender or Clash card.",
      trigger: {
        event: "cardPlayed",
      },
      observer: {
        controller: "friendly",
        colors: ["red"],
      },
      optional: true,
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash", "contender"],
            chosen: true,
          },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
  ],
});
