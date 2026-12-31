import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/undiscovered-passageway.generated.ts";
export const UndiscoveredPassageway = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may activate the Portal.",
      trigger: { event: "enterPlay" },
      optional: true,
      effects: [{ type: "activatePortal" }],
    },
    {
      kind: "static",
      text: "Opponents pay one additional resource to activate the Portal.",
      portalCostIncreaseForOpponent: 1,
    },
    {
      kind: "triggered",
      text: "At the start of your turn, while the Portal is open, you may return a Discarded Clash costing two or less from your Oblivion to play.",
      trigger: { event: "startOfTurn" },
      condition: { type: "portal", open: true },
      optional: true,
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["oblivion"],
            cardTypes: ["clash"],
            affiliations: ["discarded"],
            costAtMost: 2,
          },
          effects: [
            {
              type: "tutor",
              controller: "friendly",
              target: {
                type: "card",
                controller: "friendly",
                zones: ["oblivion"],
                cardTypes: ["clash"],
                chosen: true,
              },
              destination: "clash",
            },
          ],
        },
      ],
    },
  ],
});
