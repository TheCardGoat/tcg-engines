//
// Sticky Fingers (ac-ac2-093) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/sticky-fingers.generated.ts";

export const StickyFingers = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: 'Attached Clash card gets, "Trigger - Attack: You may put one Collection Counter on target Relic you control."',
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Trigger - Attack: You may put one Collection Counter on target Relic you control.",
          trigger: { event: "attackDeclared" },
          condition: { type: "isAttacker" },
          optional: true,
          effects: [
            {
              type: "chooseTarget",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["accessory"],
                subtypes: ["relic"],
              },
              effects: [
                {
                  type: "addCounters",
                  target: {
                    type: "card",
                    controller: "friendly",
                    cardTypes: ["accessory"],
                    subtypes: ["relic"],
                    chosen: true,
                  },
                  counter: "collection",
                  amount: 1,
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
