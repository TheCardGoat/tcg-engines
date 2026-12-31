import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate-observing.generated.ts";
export const MagnateObserving = defineCard(acPrintedCard, {
  keywords: ["observant"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Your opponents may put a card from their hand into their Resource Zone.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "playerChoice",
          controller: "opponent",
          effects: [
            {
              type: "selectCards",
              target: { type: "card", controller: "friendly", zones: ["hand"] },
              min: 0,
              max: 1,
              moveRequirement: "resource",
              then: [
                {
                  type: "tutor",
                  controller: "friendly",
                  target: { type: "selected", zones: ["hand"] },
                  destination: "resource",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
