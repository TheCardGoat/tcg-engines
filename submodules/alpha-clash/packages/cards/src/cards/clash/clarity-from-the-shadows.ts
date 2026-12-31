//
// Clarity, From the Shadows (ac-cd1-006) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-from-the-shadows.generated.ts";

export const ClarityFromTheShadows = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Engage: Send target Clash card to Oblivion.",
      phase: "primary",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "sendToOblivion",
          target: { type: "card", controller: "any", cardTypes: ["clash"], chosen: true },
        },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Defeat: Send another target Clash card you control to Oblivion.",
      trigger: { event: "defeated" },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["clash"],
            cardTypes: ["clash"],
            chosen: true,
            excludeSelf: true,
          },
        },
      ],
    },
  ],
});
