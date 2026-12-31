//
// Frontline (ac-ac2-050) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/frontline.generated.ts";

export const Frontline = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Each player may ready a Clash card they control. Until the start of your next turn, the Portal can't be activated.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "ready",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            status: "engaged",
            limit: 1,
          },
        },
        {
          type: "ready",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
            status: "engaged",
            limit: 1,
          },
        },
        {
          type: "lockPortal",
          duration: "startOfGrantedNextTurn",
        },
      ],
    },
    {
      kind: "static",
      text: "If the Portal is closed, (Harbinger symbol) Clash cards you control get +0/+1.",
      condition: {
        type: "portal",
        open: false,
      },
      statMod: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          affiliations: ["harbinger"],
        },
        defense: 1,
      },
    },
  ],
});
