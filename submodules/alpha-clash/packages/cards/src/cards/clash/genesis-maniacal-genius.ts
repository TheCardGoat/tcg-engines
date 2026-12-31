import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/genesis-maniacal-genius.generated.ts";

export const GenesisManiacalGenius = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: acPrintedCard.text,
      phase: "primary",
      oncePerTurn: true,
      cost: { kind: "engage", target: { type: "source" } },
      condition: {
        type: "cardCount",
        target: { type: "card", zones: ["resource"], controller: "friendly" },
        comparison: { operator: "gte", value: 1 },
      },
      effects: [
        {
          type: "selectCards",
          target: { type: "card", zones: ["resource"], controller: "friendly" },
          min: 1,
          max: 1,
          moveRequirement: "deck",
          then: [
            { type: "returnToDeckTop", target: { type: "selected" } },
            {
              type: "selectCards",
              target: {
                type: "card",
                zones: ["hand"],
                controller: "friendly",
                canEnterOwnerResource: true,
              },
              moveRequirement: "resource",
              min: 0,
              max: 1,
              then: [{ type: "putIntoOwnerResource", target: { type: "selected" }, engaged: true }],
            },
          ],
        },
      ],
    },
  ],
});
