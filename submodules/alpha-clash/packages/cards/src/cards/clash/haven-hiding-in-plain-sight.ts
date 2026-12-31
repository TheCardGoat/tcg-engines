//
// Haven, Hiding in Plain Sight (ac-ac1-051) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/haven-hiding-in-plain-sight.generated.ts";

export const HavenHidingInPlainSight = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Choose one - Your Contender gains two health. / - Draw one card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "chooseOne",
          options: [
            {
              label: "Your Contender gains two health.",
              effects: [
                {
                  type: "gainHealth",
                  controller: "friendly",
                  amount: 2,
                },
              ],
            },
            {
              label: "Draw one card.",
              effects: [
                {
                  type: "draw",
                  controller: "friendly",
                  amount: 1,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
