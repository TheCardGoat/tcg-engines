//
// Sonoro, the Fierce Fighter (ac-ac1-033) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sonoro-the-fierce-fighter.generated.ts";

export const SonoroTheFierceFighter = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may send another Clash card you control to Oblivion. If you do, put an (Alpha symbol) Clash card with an initial resource cost of two or less from your Oblivion into play ready.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            excludeSelf: true,
            chosen: true,
          },
        },
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            affiliations: ["alpha"],
            costAtMost: 2,
            zones: ["oblivion"],
          },
          destination: "clash",
          amount: 1,
        },
      ],
    },
  ],
});
