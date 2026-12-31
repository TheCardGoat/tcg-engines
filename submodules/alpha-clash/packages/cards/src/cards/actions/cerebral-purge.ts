import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/cerebral-purge.generated.ts";

export const CerebralPurge = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", zones: ["clash", "accessory", "clashground"], tokenOnly: true },
    },
    {
      type: "diminish",
      controller: "any",
      target: { type: "player", controller: "any", chosen: true },
      amount: { type: "movedCount" },
      preserveMovedCount: true,
    },
    {
      type: "selectCards",
      target: { type: "card", zones: ["oblivion"] },
      moveRequirement: "banished",
      min: 0,
      max: { type: "movedCount" },
      then: [{ type: "banish", target: { type: "selected", zones: ["oblivion"] } }],
    },
  ],
});
