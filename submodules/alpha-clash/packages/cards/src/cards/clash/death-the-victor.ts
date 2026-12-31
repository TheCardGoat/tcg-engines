import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-the-victor.generated.ts";

export const DeathTheVictor = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  deckRestrictions: [{ affiliations: ["harbinger"] }],
  abilities: [
    {
      kind: "triggered",
      text: "Whenever a [Death] Clash card enters play from your Oblivion, this card gets +X/+X until the end of the next clash where X is the specific resource cost of that card.",
      trigger: { event: "returnedFromOblivion" },
      observer: { owner: "friendly", cardTypes: ["clash"], characterName: "Death" },
      effects: [
        { type: "bindTarget", binding: "victor-returned", target: { type: "eventCard" } },
        {
          type: "modifyStats",
          target: { type: "source" },
          attack: {
            type: "boundProperty",
            binding: "victor-returned",
            property: "specificResourceCost",
          },
          defense: {
            type: "boundProperty",
            binding: "victor-returned",
            property: "specificResourceCost",
          },
          duration: "endOfNextClash",
        },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Attack: You may send a [Death] Clash card you control to Oblivion. If you do, this card gets Flight until the end of the clash.",
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            characterName: "Death",
            zones: ["clash"],
          },
          moveRequirement: "sendOblivion",
          min: 0,
          max: 1,
          then: [
            { type: "sendToOblivion", target: { type: "selected" } },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "gainKeyword",
                  target: { type: "source" },
                  keyword: "flight",
                  duration: "endOfClash",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
