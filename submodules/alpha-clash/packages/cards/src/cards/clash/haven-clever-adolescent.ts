//
// Haven, Clever Adolescent (ac-ac2-080) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/haven-clever-adolescent.generated.ts";

export const HavenCleverAdolescent = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Defeat: Choose one - Your Contender loses two health, then you draw one card. / - Your Contender gains two health, then you discard one card.",
      trigger: {
        event: "defeated",
      },
      effects: [
        {
          type: "chooseOne",
          options: [
            {
              label: "Your Contender loses two health, then you draw one card.",
              effects: [
                {
                  type: "loseHealth",
                  controller: "friendly",
                  amount: 2,
                },
                {
                  type: "draw",
                  controller: "friendly",
                  amount: 1,
                },
              ],
            },
            {
              label: "Your Contender gains two health, then you discard one card.",
              effects: [
                {
                  type: "gainHealth",
                  controller: "friendly",
                  amount: 2,
                },
                {
                  type: "discard",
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
