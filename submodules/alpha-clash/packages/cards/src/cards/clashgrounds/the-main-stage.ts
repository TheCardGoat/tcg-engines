import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/the-main-stage.generated.ts";
export const TheMainStage = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Ready all friendly Clash cards. Those cards can't attack this turn.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "ready",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
        },
        {
          type: "preventAttacking",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "static",
      text: "Earth Clash cards get Trigger - Defeat: Exhaust target engaged Clash card.",
      grantAbility: {
        target: {
          type: "card",
          cardTypes: ["clash"],
          zones: ["clash"],
          controller: "any",
          planets: ["Earth"],
        },
        ability: {
          kind: "triggered",
          text: "Trigger - Defeat: Exhaust target engaged Clash card.",
          trigger: { event: "defeated" },
          effects: [
            {
              type: "chooseTarget",
              target: { type: "card", cardTypes: ["clash"], zones: ["clash"], status: "engaged" },
              effects: [
                {
                  type: "exhaust",
                  target: {
                    type: "card",
                    cardTypes: ["clash"],
                    zones: ["clash"],
                    status: "engaged",
                    chosen: true,
                  },
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
