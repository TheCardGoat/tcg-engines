import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/moxie-steel-siren.generated.ts";

export const MoxieSteelSiren = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "attackDeclared" },
      text: "May send a Weapon to draw one.",
      optional: true,
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["accessory", "clash"],
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            chosen: true,
          },
        },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});
