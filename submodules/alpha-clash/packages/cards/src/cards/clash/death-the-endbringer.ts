import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-the-endbringer.generated.ts";
export const DeathTheEndbringer = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "At the start of your turn, if the Portal is open, you may return a Clash costing three or less; a Harbinger gets +2/+2 and Necrotic this turn.",
      trigger: { event: "startOfTurn" },
      condition: { type: "portal", open: true },
      recheckConditionOnResolution: true,
      optional: true,
      effects: [
        {
          type: "effectGroup",
          effects: [
            {
              type: "bindTarget",
              binding: "recovered",
              target: {
                type: "card",
                controller: "friendly",
                zones: ["oblivion"],
                cardTypes: ["clash"],
                costAtMost: 3,
                chosen: true,
              },
            },
            {
              type: "tutor",
              controller: "friendly",
              target: { type: "bound", binding: "recovered" },
              destination: "clash",
            },
            {
              type: "conditional",
              condition: {
                type: "allOf",
                conditions: [
                  { type: "movedCountAtLeast", value: 1 },
                  { type: "chosenTargetHasAffiliation", affiliations: ["harbinger"] },
                ],
              },
              then: [
                {
                  type: "modifyStats",
                  target: { type: "bound", binding: "recovered" },
                  attack: 2,
                  defense: 2,
                  duration: "endOfTurn",
                },
                {
                  type: "gainKeyword",
                  target: { type: "bound", binding: "recovered" },
                  keyword: "necrotic",
                  duration: "endOfTurn",
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "At the start of each opponent's turn, they must send a Clash card they control to Oblivion.",
      trigger: { event: "startOfTurn", opponentTurn: true },
      effects: [
        {
          type: "playerChoice",
          controller: "opponent",
          effects: [
            {
              type: "selectCards",
              min: 1,
              max: 1,
              // Appendix C (AC2-010): targeting protection applies, but Safeguard does not.
              targeted: "ignoreSafeguard",
              target: {
                type: "card",
                controller: "friendly",
                zones: ["clash"],
                cardTypes: ["clash"],
              },
              then: [
                {
                  type: "sendToOblivion",
                  must: true,
                  target: {
                    type: "selected",
                    zones: ["clash"],
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
