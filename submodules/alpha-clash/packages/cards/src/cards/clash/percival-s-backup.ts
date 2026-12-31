import { ILLICIT_GOODS } from "../../authoring/tokens.ts";
import { ourRelics, theirRelics } from "../../authoring/nexus.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/percival-s-backup.generated.ts";

export const PercivalSBackup = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "With fewer Relics, play a cheap Accessory or create Goods with a free Action.",
      trigger: { event: "enterPlay" },
      condition: { type: "compareCounts", left: ourRelics, right: theirRelics, operator: "lt" },
      recheckConditionOnResolution: true,
      effects: [
        {
          type: "chooseOne",
          prompt: "Call for backup",
          options: [
            {
              label: "Put an Accessory into play",
              effects: [
                {
                  type: "selectCards",
                  min: 1,
                  max: 1,
                  target: {
                    type: "card",
                    zones: ["hand"],
                    cardTypes: ["accessory"],
                    costAtMost: 1,
                    controller: "friendly",
                  },
                  then: [
                    {
                      type: "tutor",
                      target: { type: "selected" },
                      controller: "friendly",
                      destination: "accessoryZone",
                    },
                  ],
                },
              ],
            },
            {
              label: "Create Illicit Goods",
              effects: [
                { type: "createTokens", token: ILLICIT_GOODS, amount: 1, freeActionThisTurn: true },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "Two Relics grant +1/+1.",
      condition: {
        type: "cardCount",
        target: ourRelics,
        comparison: { operator: "gte", value: 2 },
      },
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
    },
  ],
});
