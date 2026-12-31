import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-omniscient-envoy.generated.ts";

export const ClarityOmniscientEnvoy = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Gain defense if behind by five health; then foretell two and draw.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "conditional",
          condition: { type: "compareContenderHealth", offset: 5 },
          then: [
            { type: "modifyStats", target: { type: "self" }, defense: 2, duration: "endOfTurn" },
          ],
        },
        { type: "foretell", controller: "friendly", amount: 2 },
        { type: "draw", controller: "friendly", amount: 1 },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Defeat: Friendly Alpha and Rogue Clash cards get +1/+1 and Undisputed.",
      trigger: { event: "defeated" },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["clash"],
            affiliations: ["alpha", "rogue"],
          },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
        {
          type: "gainKeyword",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["clash"],
            affiliations: ["alpha", "rogue"],
          },
          keyword: "undisputed",
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
