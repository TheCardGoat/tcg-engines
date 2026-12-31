import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cadavros-wretched-one.generated.ts";

export const CadavrosWretchedOne = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["savior"] }],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: Send a token you control to Oblivion for +1/+0 this clash.",
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "selectCards",
          min: 1,
          max: 1,
          moveRequirement: "sendOblivion",
          target: {
            type: "card",
            zones: ["accessory", "clash"],
            controller: "friendly",
            tokenOnly: true,
          },
          then: [
            { type: "sendToOblivion", target: { type: "selected" } },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "modifyStats",
                  attack: 1,
                  duration: "endOfClash",
                  target: { type: "self" },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
