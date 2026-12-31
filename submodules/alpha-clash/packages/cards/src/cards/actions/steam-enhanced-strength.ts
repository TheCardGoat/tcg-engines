import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/steam-enhanced-strength.generated.ts";

const contender = { type: "contender", controller: "friendly" } as const;
export const SteamEnhancedStrength = defineCard(acPrintedCard, {
  effects: [
    {
      type: "chooseCount",
      controller: "friendly",
      max: 3,
      prompt: "Choose how many cards to diminish (0–3)",
      then: [
        { type: "diminish", controller: "friendly", amount: { type: "chosenCount" } },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            {
              type: "conditional",
              condition: { type: "diminishedHadDiscover" },
              then: [
                {
                  type: "modifyStats",
                  target: contender,
                  attack: 2,
                  defense: 1,
                  duration: "endOfTurn",
                },
              ],
              otherwise: [
                {
                  type: "modifyStats",
                  target: contender,
                  attack: 1,
                  defense: 0,
                  duration: "endOfTurn",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
