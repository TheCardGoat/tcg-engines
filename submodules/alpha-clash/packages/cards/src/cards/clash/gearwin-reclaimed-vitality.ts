//
// Gearwin, Reclaimed Vitality (ac-ac7-151) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/gearwin-reclaimed-vitality.generated.ts";

export const GearwinReclaimedVitality = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Send an Accessory you control to Oblivion. If you do, target Contender gains two health.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            zones: ["accessory"],
            chosen: true,
          },
        },
        { type: "gainHealth", controller: "friendly", amount: 2 },
      ],
    },
  ],
});
