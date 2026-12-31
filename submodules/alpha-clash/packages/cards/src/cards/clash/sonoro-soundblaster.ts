import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sonoro-soundblaster.generated.ts";
export const SonoroSoundblaster = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When another friendly card effect engages this card, you may ready another friendly Clash.",
      trigger: { event: "becomesEngaged", byControlledEffect: true, fromAnotherCard: true },
      optional: true,
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["clash"],
            excludeSelf: true,
          },
          effects: [
            {
              type: "ready",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["clash"],
                excludeSelf: true,
                chosen: true,
              },
            },
          ],
        },
      ],
    },
  ],
});
