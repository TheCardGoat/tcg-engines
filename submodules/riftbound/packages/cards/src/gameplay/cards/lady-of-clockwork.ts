import type { CanonicalCardDefinition } from "../definition.ts";

/** Lady of Clockwork */
export const card: CanonicalCardDefinition = {
  id: "rad-145-167",
  printings: ["rad-145-167", "rad-171-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "main",
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        targets: [{ kind: "gear", relation: "friendly" }],
        effects: [{ type: "animateGear", target: 0 }],
      },
    ],
  },
};
