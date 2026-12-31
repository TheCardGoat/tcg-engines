//
// Haven, Now You See Me (ac-db1-118) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/haven-now-you-see-me.generated.ts";

export const HavenNowYouSeeMe = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Obstruct: You may send another target Clash card you control to Oblivion. If you do, put two Collection Counters on target Relic you control.",
      trigger: { event: "obstructDeclared" },
      condition: { type: "isObstructor" },
      effects: [
        {
          type: "optional",
          prompt: "Send another Clash card you control to Oblivion?",
          effects: [
            {
              type: "chooseTarget",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                excludeSelf: true,
                zones: ["clash"],
              },
              prompt: "Send another Clash card you control to Oblivion",
              effects: [
                {
                  type: "sendToOblivion",
                  target: {
                    type: "card",
                    controller: "friendly",
                    cardTypes: ["clash"],
                    excludeSelf: true,
                    zones: ["clash"],
                    chosen: true,
                  },
                },
                {
                  type: "chooseTarget",
                  target: {
                    type: "card",
                    controller: "friendly",
                    cardTypes: ["accessory"],
                    subtypes: ["relic"],
                  },
                  prompt: "Put two Collection Counters on target Relic you control",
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
                      amount: 2,
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
