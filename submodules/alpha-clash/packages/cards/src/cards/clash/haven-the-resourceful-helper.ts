//
// Haven, the Resourceful Helper (ac-ac1-055) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/haven-the-resourceful-helper.generated.ts";

export const HavenTheResourcefulHelper = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If you control another Clash card from Earth, you may draw one card.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      recheckConditionOnResolution: true,
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["clash"],
          cardTypes: ["clash"],
          planets: ["Earth"],
          excludeSelf: true,
        },
        comparison: { operator: "gte", value: 1 },
      },
      effects: [
        {
          type: "draw",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});
