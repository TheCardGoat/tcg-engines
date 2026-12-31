import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/hasty-arrangement.generated.ts";

export const HastyArrangement = defineCard(acPrintedCard, {
  effects: [
    {
      type: "selectCards",
      target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
      min: 1,
      max: 1,
      then: [{ type: "empower", target: { type: "selected" } }],
    },
  ],
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "The holder gets Superspeed and may move Hasty Arrangement on Defeat.",
      grantKeyword: { keyword: "superspeed", target: { type: "self" } },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "defeated" },
          text: "Trigger - Defeat: You may attach this Hasty Arrangement to another Clash card you control.",
          effects: [
            {
              type: "selectCards",
              target: {
                type: "card",
                zones: ["clash"],
                controller: "friendly",
                cardTypes: ["clash"],
                excludeSelf: true,
              },
              min: 0,
              max: 1,
              then: [
                {
                  type: "empower",
                  attachment: { type: "bound", binding: "grantingCard" },
                  target: { type: "selected" },
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
