import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/rizlac-swift-mauler.generated.ts";

export const RizlacSwiftMauler = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "attackDeclared" },
      condition: { type: "portal", open: true },
      text: "May send a set card on attack for +2 attack this turn.",
      effects: [
        {
          type: "selectCards",
          target: { type: "card", controller: "friendly", zones: ["accessory"], faceDown: true },
          min: 0,
          max: 1,
          moveRequirement: "sendOblivion",
          then: [
            { type: "sendToOblivion", target: { type: "selected", zones: ["accessory"] } },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "modifyStats",
                  attack: 2,
                  duration: "endOfTurn",
                  target: { type: "source" },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
