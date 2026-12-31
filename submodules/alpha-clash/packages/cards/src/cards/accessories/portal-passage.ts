import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/portal-passage.generated.ts";
const passage = {
  kind: "activated",
  cost: { kind: "engage", target: { type: "self" } },
  effects: [
    {
      type: "removeCounters",
      target: { type: "self" },
      counter: "collection",
      amount: 1,
      then: [{ type: "activatePortal" }],
    },
  ],
} as const;
export const PortalPassage = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Enters play with two Collection Counters.",
      entersWithCounters: { counter: "collection", amount: 2 },
    },
    { ...passage, text: "Engage, remove a Collection Counter and activate the Portal." },
    {
      ...passage,
      counter: "play",
      text: "Counter - Play: Engage, remove a Collection Counter and activate the Portal.",
    },
  ],
});
