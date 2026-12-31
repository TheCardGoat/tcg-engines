//
// Clarity, Foreseeing Fate (ac-ac1-061) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-foreseeing-fate.generated.ts";

export const ClarityForeseeingFate = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Choose one - (Alpha symbol) Clash cards you control get +2/+0 until end of turn. / - (Rogue symbol) Clash cards you control get +2/+0 until end of turn.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "chooseOne",
          options: [
            {
              label: "(Alpha symbol) Clash cards you control get +2/+0 until end of turn.",
              effects: [
                {
                  type: "modifyStats",
                  target: {
                    type: "card",
                    controller: "friendly",
                    cardTypes: ["clash"],
                    affiliations: ["alpha"],
                  },
                  attack: 2,
                  defense: 0,
                  duration: "endOfTurn",
                },
              ],
            },
            {
              label: "(Rogue symbol) Clash cards you control get +2/+0 until end of turn.",
              effects: [
                {
                  type: "modifyStats",
                  target: {
                    type: "card",
                    controller: "friendly",
                    cardTypes: ["clash"],
                    affiliations: ["rogue"],
                  },
                  attack: 2,
                  defense: 0,
                  duration: "endOfTurn",
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "activated",
      text: "Once per turn, during your Primary Phase, look at the top two cards of your deck, add one to your hand, and put the other on the bottom.",
      phase: "primary",
      oncePerTurn: true,
      effects: [
        {
          type: "lookTopPick",
          amount: 2,
          optionalPick: false,
          remainderDestination: "bottom",
          target: { type: "card", controller: "friendly", zones: ["deck"] },
        },
      ],
    },
  ],
});
