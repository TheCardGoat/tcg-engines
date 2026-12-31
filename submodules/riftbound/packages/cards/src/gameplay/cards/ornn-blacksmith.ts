import type { CanonicalCardDefinition } from "../definition.ts";

/** Ornn, Blacksmith */
export const card: CanonicalCardDefinition = {
  id: "sfd-058-221",
  printings: ["sfd-058-221", "sfd-058a-221"],
  behavior: {
    effects: [],
    triggers: (["play", "hold"] as const).map((event) => ({
      event,
      effects: [
        {
          type: "inspectDeck",
          amount: 4,
          remainder: "rest",
          select: { kind: "gear", optional: true, reveal: true, destination: "draw" },
        },
        { type: "recycleCards", to: { selected: "rest" } },
      ],
    })),
  },
};
