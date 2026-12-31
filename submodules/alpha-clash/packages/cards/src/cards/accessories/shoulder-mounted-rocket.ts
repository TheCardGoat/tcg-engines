//
// Shoulder-Mounted Rocket (ac-ac6-030) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/shoulder-mounted-rocket.generated.ts";

export const ShoulderMountedRocket = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "The host gains the rocket attack.",
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Diminish one and deal its initial cost to target opposing Clash card. Send the Rocket to Oblivion for three or more damage.",
          trigger: { event: "attackDeclared" },
          effects: [
            { type: "diminish", controller: "friendly", amount: 1, bind: "rocket" },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "dealDamage",
                  target: {
                    type: "declared",
                    index: 0,
                    selector: {
                      type: "card",
                      zones: ["clash"],
                      cardTypes: ["clash"],
                      controller: "opponent",
                    },
                  },
                  amount: {
                    type: "boundProperty",
                    binding: "rocket",
                    property: "resourceCostTotal",
                  },
                  damageType: "non-clash",
                  minimumDealt: 3,
                  thenIfDealt: [
                    { type: "sendToOblivion", target: { type: "bound", binding: "grantingCard" } },
                  ],
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
