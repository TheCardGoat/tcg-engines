//
// Haven, Bountiful Collector (ac-ac1-094) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/haven-bountiful-collector.generated.ts";

export const HavenBountifulCollector = defineCard(acPrintedCard, {
  deckRestrictions: [{ colors: ["blue"] }, { planets: ["Earth"] }],
  abilities: [
    {
      kind: "static",
      text: "You may only play one [Haven, Bountiful Collector] per turn.",
      playLimit: {
        controller: "friendly",
        amount: 1,
        names: ["Haven, Bountiful Collector", "Haven, Bountiful Collector (Iconic Rare)"],
      },
    },
    {
      kind: "triggered",
      text: "Trigger - Enter: You may put one card from your hand into your Resource Zone engaged.",
      trigger: { event: "enterPlay" },
      optional: true,
      effects: [
        {
          type: "selectCards",
          target: { type: "card", controller: "friendly", zones: ["hand"] },
          min: 0,
          max: 1,
          moveRequirement: "resource",
          then: [
            {
              type: "tutor",
              controller: "friendly",
              target: { type: "selected", zones: ["hand"] },
              destination: "resource",
              enterEngaged: true,
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Return target non-Trap Accessory from your Oblivion to your hand.",
      trigger: {
        event: "defeated",
      },
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            excludeSubtypes: ["trap"],
            zones: ["oblivion"],
          },
          prompt: "Return a non-Trap Accessory from your Oblivion",
          effects: [
            {
              type: "tutor",
              controller: "friendly",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["accessory"],
                excludeSubtypes: ["trap"],
                zones: ["oblivion"],
                chosen: true,
              },
              destination: "hand",
              amount: 1,
            },
          ],
        },
      ],
    },
  ],
});
