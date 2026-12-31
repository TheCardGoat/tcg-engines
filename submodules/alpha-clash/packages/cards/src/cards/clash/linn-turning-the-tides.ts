//
// LINN, Turning the Tides (ac-ac3-093) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/linn-turning-the-tides.generated.ts";

export const LinnTurningTheTides = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Victory: Choose one - Target player diminishes two cards. / - Put a Bounty Counter on target Clash card you don't control.",
      trigger: {
        event: "victory",
      },
      effects: [
        {
          type: "chooseOne",
          options: [
            {
              label: "Target player diminishes two cards.",
              effects: [
                {
                  type: "diminish",
                  controller: "friendly",
                  target: { type: "player", controller: "any", chosen: true },
                  amount: 2,
                },
              ],
            },
            {
              label: "Put a Bounty Counter on target Clash card you don't control.",
              effects: [
                {
                  type: "addCounters",
                  target: {
                    type: "card",
                    controller: "opponent",
                    cardTypes: ["clash"],
                    chosen: true,
                  },
                  counter: "bounty",
                  amount: 1,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
