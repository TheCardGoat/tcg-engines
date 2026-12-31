//
// Death, the Dreadful (ac-ac2-009) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-the-dreadful.generated.ts";

export const DeathTheDreadful = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may activate the Portal.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "activatePortal",
        },
      ],
    },
    {
      kind: "triggered",
      text: "Target Contender loses two health. Then that Contender's controller draws one card.",
      trigger: {
        event: "defeated",
      },
      effects: [
        {
          type: "effectGroup",
          effects: [
            {
              type: "loseHealth",
              controller: "any",
              target: { type: "contender", controller: "any", chosen: true },
              amount: 2,
            },
            {
              type: "draw",
              controller: "any",
              target: { type: "contender", controller: "any", chosen: true },
              amount: 1,
            },
          ],
        },
      ],
    },
  ],
});
