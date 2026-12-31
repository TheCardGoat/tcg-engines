import type { CanonicalCardDefinition } from "../definition.ts";

/** Demacian Standard */
export const card: CanonicalCardDefinition = {
  id: "rad-156-167",
  printings: ["rad-156-167"],
  behavior: {
    effects: [],
    keywords: { deploy: 1 },
    triggers: [
      {
        event: "attack",
        scope: "friendly",
        subject: { kind: "unit", here: true },
        oncePerEvent: true,
        targets: [{ kind: "unit", relation: "friendly", linkedCards: true }],
        effects: [{ type: "modify", amount: 2, to: { target: 0 } }],
      },
      { event: "hold", optional: true, effects: [{ type: "return", to: "self" }] },
    ],
  },
};
