import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/the-absence-hunger-manifest.generated.ts";

export const TheAbsenceHungerManifest = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      counter: "play",
      text: "Counter - Play. Engage. You may activate the Portal. Gain Daunting unless target opponent discards.",
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        { type: "optional", prompt: "Activate the Portal?", effects: [{ type: "activatePortal" }] },
        {
          type: "playerChoice",
          controller: "opponent",
          target: { type: "player", controller: "opponent", chosen: true },
          effects: [
            {
              type: "selectCards",
              target: { type: "card", controller: "friendly", zones: ["hand"] },
              min: 0,
              max: 1,
              prompt: "Discard a card to prevent Daunting?",
              then: [
                {
                  type: "conditional",
                  condition: {
                    type: "compareAmounts",
                    left: { type: "selectedCount" },
                    operator: "gt",
                    right: 0,
                  },
                  then: [{ type: "discardSelected" }],
                  otherwise: [
                    {
                      type: "gainKeyword",
                      target: { type: "source" },
                      duration: "endOfTurn",
                      keyword: "daunting",
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "While the Portal is open, cards with Daunting get +1/+1.",
      condition: { type: "portal", open: true },
      statMod: { target: { type: "card", keywords: ["daunting"] }, attack: 1, defense: 1 },
    },
  ],
});
