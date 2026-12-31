//
// Wanted (ac-ac6-127) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/wanted.generated.ts";

export const Wanted = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever an [Alpha Hunter symbol] is defeated, you may engage this card. If you do, put a Bounty Counter on target Clash card you don't control.",
      trigger: { event: "defeated" },
      observer: { affiliations: ["alpha-hunter"], cardTypes: ["clash"] },
      effects: [
        {
          type: "optional",
          prompt: "Engage Wanted?",
          effects: [
            { type: "engage", target: { type: "self" } },
            {
              type: "chooseTarget",
              target: {
                type: "card",
                controller: "opponent",
                cardTypes: ["clash"],
                zones: ["clash"],
              },
              prompt: "Put a Bounty Counter on target Clash card you don't control",
              effects: [
                {
                  type: "addCounters",
                  target: {
                    type: "card",
                    controller: "opponent",
                    cardTypes: ["clash"],
                    zones: ["clash"],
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
