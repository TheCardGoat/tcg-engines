import type { CanonicalCardDefinition } from "../definition.ts";

/** Lulu, Whimsical */
export const card: CanonicalCardDefinition = {
  id: "rad-110-167",
  printings: ["rad-110-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        optional: true,
        targets: [{ kind: "unit", other: true }],
        effects: [{ type: "setBaseMight", to: { target: 0 }, amount: 4 }],
      },
    ],
  },
};
