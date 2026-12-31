//
// Warcry, Spirited Fighter (ac-ac2-062) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/warcry-spirited-fighter.generated.ts";

export const WarcrySpiritedFighter = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If the Portal is open, you may put an (Alpha Symbol) or (Rogue symbol) Clash card with an initial resource cost of one or less from your hand into your Clash Zone.",
      trigger: { event: "enterPlay" },
      condition: { type: "portal", open: true },
      optional: true,
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            affiliations: ["alpha", "rogue"],
            costAtMost: 1,
            zones: ["hand"],
          },
          destination: "clash",
          amount: 1,
        },
      ],
    },
  ],
});
