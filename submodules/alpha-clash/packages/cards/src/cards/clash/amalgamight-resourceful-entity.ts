import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/amalgamight-resourceful-entity.generated.ts";

export const AmalgamightResourcefulEntity = defineCard(acPrintedCard, {
  abilities: [
    { kind: "static", text: "Use resources as any color to pay Graft costs.", graftAnyColor: true },
    {
      kind: "triggered",
      text: "The first time you resolve Graft each turn, ready a resource.",
      trigger: { event: "grafted" },
      oncePerTurn: true,
      effects: [
        {
          type: "selectCards",
          target: { type: "card", zones: ["resource"], controller: "friendly", status: "engaged" },
          min: 1,
          max: 1,
          then: [{ type: "ready", target: { type: "selected" } }],
        },
      ],
    },
  ],
});
