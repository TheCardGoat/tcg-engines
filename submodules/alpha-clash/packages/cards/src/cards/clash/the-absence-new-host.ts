import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/the-absence-new-host.generated.ts";

export const TheAbsenceNewHost = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["destroyer"] }],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Victory: Target opposing Contender loses X health where X is the specific resource cost of the defeated Clash card.",
      trigger: { event: "victory" },
      effects: [
        {
          type: "loseHealth",
          controller: "opponent",
          target: { type: "contender", controller: "opponent", chosen: true },
          amount: { type: "eventCardProperty", property: "specificResourceCost" },
        },
      ],
    },
    {
      kind: "triggered",
      text: "Void: Target Contender with more health than your Contender loses one health. If they do, your Contender gains one health.",
      trigger: { event: "banished" },
      effects: [
        {
          type: "effectGroup",
          effects: [
            {
              type: "loseHealth",
              controller: "opponent",
              amount: 1,
              target: {
                type: "contender",
                controller: "any",
                healthAboveFriendly: true,
                chosen: true,
              },
            },
            { type: "gainHealth", controller: "friendly", amount: 1 },
          ],
        },
      ],
    },
  ],
});
