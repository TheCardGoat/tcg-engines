//
// Moxie, Primed to Clash (ac-ac1-010) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/moxie-primed-to-clash.generated.ts";

export const MoxiePrimedToClash = defineCard(acPrintedCard, {
  selfCostReduction: {
    optional: true,
    pips: {
      black: {
        type: "count",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["accessory"],
          subtypes: ["weapon"],
          zones: ["clash", "accessory"],
        },
      },
    },
  },
  abilities: [
    {
      kind: "static",
      text: "You may only play one Moxie, Primed to Clash per turn.",
      playLimit: { controller: "friendly", amount: 1, names: ["Moxie, Primed to Clash"] },
    },
    {
      kind: "triggered",
      text: "Trigger - Enter: You may send target (Alpha symbol) Clash card with an initial resource cost of two or less to Oblivion.",
      trigger: { event: "enterPlay" },
      optional: true,
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            affiliations: ["alpha"],
            costAtMost: 2,
            chosen: true,
          },
        },
      ],
    },
  ],
});
