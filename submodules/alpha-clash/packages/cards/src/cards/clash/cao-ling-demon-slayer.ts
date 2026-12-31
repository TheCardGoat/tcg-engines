import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cao-ling-demon-slayer.generated.ts";

export const CaoLingDemonSlayer = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "While open, may activate the Portal to get +1/+1 this turn.",
      trigger: { event: "enterPlay" },
      condition: { type: "portal", open: true },
      effects: [
        {
          type: "optional",
          prompt: "Activate the Portal?",
          effects: [
            {
              type: "activatePortal",
              then: [
                {
                  type: "modifyStats",
                  target: { type: "self" },
                  attack: 1,
                  defense: 1,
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
