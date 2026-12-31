//
// Retribution (ac-ac6-028) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/retribution.generated.ts";

export const Retribution = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may activate the Portal.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "optional",
          prompt: "Activate the Portal?",
          effects: [{ type: "activatePortal" }],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Whenever a Clash card you control is defeated, you may engage this card. If you do, your Contender loses one health and you draw a card.",
      trigger: { event: "defeated" },
      observer: { controller: "friendly", cardTypes: ["clash"] },
      effects: [
        {
          type: "optional",
          prompt: "Engage Retribution?",
          effects: [
            { type: "engage", target: { type: "self" } },
            { type: "loseHealth", controller: "friendly", amount: 1 },
            { type: "draw", controller: "friendly", amount: 1 },
          ],
        },
      ],
    },
  ],
});
