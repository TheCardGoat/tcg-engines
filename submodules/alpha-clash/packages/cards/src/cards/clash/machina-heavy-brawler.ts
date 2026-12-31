//
// Machina, Heavy Brawler (ac-st2-008) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/machina-heavy-brawler.generated.ts";

export const MachinaHeavyBrawler = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Put target non-Trap Accessory with an initial resource cost of two or less from your Oblivion into your Accessory Zone.",
      trigger: { event: "attackDeclared" },
      condition: { type: "isAttacker" },
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["oblivion"],
            cardTypes: ["accessory"],
            excludeSubtypes: ["trap"],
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
                cardTypes: ["accessory"],
                excludeSubtypes: ["trap"],
                costAtMost: 2,
                chosen: true,
              },
              destination: "accessoryZone",
            },
          ],
        },
      ],
    },
  ],
});
