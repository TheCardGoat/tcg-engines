import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-good-omen.generated.ts";

export const ClarityGoodOmen = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "At the start of the Draw Step name a card type, reveal the top card and grant Safeguard if correct.",
      trigger: { event: "startOfDrawStep" },
      effects: [
        {
          type: "bindTarget",
          binding: "ally",
          target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
        },
        {
          type: "chooseOne",
          duringResolution: true,
          prompt: "Name a card type",
          options: (["clash", "clashground", "action", "accessory", "contender"] as const).map(
            (type) => ({
              label: type[0].toUpperCase() + type.slice(1),
              effects: [
                {
                  type: "revealTop" as const,
                  count: 1,
                  controller: "friendly" as const,
                  remainder: "topOfDeck" as const,
                  bind: "omen",
                },
                {
                  type: "conditional" as const,
                  condition: { type: "boundCardType" as const, binding: "omen", cardTypes: [type] },
                  then: [
                    {
                      type: "gainKeyword" as const,
                      target: { type: "bound" as const, binding: "ally" },
                      keyword: "safeguard" as const,
                      duration: "endOfTurn" as const,
                    },
                  ],
                },
              ],
            }),
          ),
        },
      ],
    },
  ],
});
