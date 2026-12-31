import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/syndicate-member-the-elder.generated.ts";

export const SyndicateMemberTheElder = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Control three Relics for +1/+1.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["accessory"],
          cardTypes: ["accessory"],
          subtypes: ["relic"],
          controller: "friendly",
        },
        comparison: { operator: "gte", value: 3 },
      },
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
    },
    {
      kind: "triggered",
      text: "Accumulate on defeat.",
      trigger: { event: "defeated" },
      effects: [{ type: "accumulate" }],
    },
  ],
});
