import { ourMinions } from "../../authoring/war.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-harbinger-of-madness.generated.ts";

export const WarHarbingerOfMadness = defineCard(acPrintedCard, {
  keywords: ["breakthrough"],
  abilities: [
    {
      kind: "triggered",
      text: "Enter. You may send one War Minion to search for a red Contender Weapon.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "selectCards",
          target: ourMinions,
          min: 0,
          max: 1,
          prompt: "Send a War Minion to Oblivion?",
          moveRequirement: "sendOblivion",
          then: [
            { type: "sendToOblivion", target: { type: "selected", zones: ["clash"] } },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "selectCards",
                  target: {
                    type: "card",
                    zones: ["deck"],
                    controller: "friendly",
                    cardTypes: ["accessory"],
                    subtypes: ["contender-weapon"],
                    colors: ["red"],
                    excludeKeywords: ["unrivaled"],
                  },
                  min: 0,
                  max: 1,
                  prompt: "Search for a red Contender Weapon",
                  then: [
                    { type: "revealCards", target: { type: "selected", zones: ["deck"] } },
                    { type: "shuffleDeck", controller: "friendly" },
                    {
                      type: "tutor",
                      target: { type: "selected", zones: ["deck"] },
                      controller: "friendly",
                      destination: "topOfDeck",
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Attack. Get +1/+0 for each War Minion token defeated or sent to Oblivion this turn.",
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "modifyStats",
          target: { type: "source" },
          attack: { type: "defeatedOrSentClashTokens", name: "War Minion" },
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
