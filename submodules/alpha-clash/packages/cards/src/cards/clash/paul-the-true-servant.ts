import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/paul-the-true-servant.generated.ts";

export const PaulTheTrueServant = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      text: "Add one counter of a type already on each permanent, then copy one of each token type target player controls.",
      effects: [
        { type: "addExistingCounterToEachPermanent" },
        {
          type: "copyTokens",
          distinctNames: true,
          target: {
            type: "playerCards",
            player: { type: "player", controller: "any", chosen: true },
            selector: { type: "card", zones: ["clash", "accessory"], tokenOnly: true },
          },
        },
      ],
    },
    {
      kind: "triggered",
      trigger: { event: "defeated" },
      text: "May send another Paul to shuffle this card into your deck.",
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["clash", "accessory", "clashground"],
            characterName: "Paul",
            excludeSelf: true,
          },
          min: 0,
          max: 1,
          moveRequirement: "sendOblivion",
          then: [
            { type: "sendToOblivion", target: { type: "selected" } },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [{ type: "shuffleAfterDefeat" }],
            },
          ],
        },
      ],
    },
  ],
});
