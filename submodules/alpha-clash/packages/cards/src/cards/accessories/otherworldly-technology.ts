//
// Otherworldly Technology (ac-ac7-136) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { ourAccessories, enemyAccessories } from "../../authoring/nexus.ts";
const visible = { faceDown: false, excludeSubtypes: ["trap"] } as const;
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/otherworldly-technology.generated.ts";

export const OtherworldlyTechnology = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "At the end of your turn while attached, draw a card if you have more face-up non-Trap Accessories.",
      trigger: { event: "endOfTurn" },
      condition: {
        type: "allOf",
        conditions: [
          { type: "selfAttached" },
          {
            type: "compareCounts",
            operator: "gt",
            left: { ...ourAccessories, ...visible },
            right: { ...enemyAccessories, ...visible },
          },
        ],
      },
      recheckConditionOnResolution: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
