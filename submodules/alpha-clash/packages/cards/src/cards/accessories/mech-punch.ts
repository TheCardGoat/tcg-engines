//
// Mech Punch (ac-ac6-027) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/mech-punch.generated.ts";

export const MechPunch = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Discover: Your Contender may lose two health. If you do, put this card into play.",
      trigger: { event: "diminished" },
      effects: [
        {
          type: "optional",
          prompt: "Lose two health to put Mech Punch into play?",
          effects: [
            { type: "loseHealth", controller: "friendly", amount: 2 },
            {
              type: "tutor",
              controller: "friendly",
              target: { type: "eventCard" },
              destination: "accessoryZone",
            },
          ],
        },
      ],
    },
  ],
});
