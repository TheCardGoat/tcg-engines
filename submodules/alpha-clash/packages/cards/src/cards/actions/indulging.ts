import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/indulging.generated.ts";

export const Indulging = defineCard(acPrintedCard, {
  effects: [
    {
      type: "empower",
      target: {
        type: "card",
        zones: ["clash", "accessory"],
        controller: "friendly",
        cardTypes: ["clash", "accessory"],
        excludeSubtypes: ["trap"],
        chosen: true,
      },
    },
  ],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "putIntoOblivion" },
      condition: { type: "selfInZone", zone: "oblivion" },
      text: "When this goes to Oblivion, target player discards a random card.",
      effects: [
        {
          type: "discard",
          controller: "any",
          target: { type: "player", controller: "any", chosen: true },
          random: true,
          amount: 1,
        },
      ],
    },
  ],
});
