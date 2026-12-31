//
// Webber, Holding Ground (ac-st3-003) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/webber-holding-ground.generated.ts";

export const WebberHoldingGround = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Return target Weapon from your Oblivion to your Accessory Zone.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["oblivion"],
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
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
                subtypes: ["weapon"],
                chosen: true,
              },
              destination: "accessoryZone",
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "[Moxie] Clash cards you control get +0/+1.",
      statMod: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          nameIncludes: "Moxie",
        },
        defense: 1,
      },
    },
  ],
});
