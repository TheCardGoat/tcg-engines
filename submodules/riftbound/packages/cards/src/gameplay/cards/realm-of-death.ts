import type { CanonicalCardDefinition } from "../definition.ts";

/** Realm of Death */
export const card: CanonicalCardDefinition = {
  id: "rad-144-167",
  printings: ["rad-144-167"],
  behavior: {
    targets: [
      { kind: "unit", relation: "enemy" },
      { kind: "unit", relation: "friendly" },
    ],
    effects: [
      { type: "modify", amount: -2, to: { target: 0 } },
      { type: "modify", amount: 2, to: { target: 1 } },
      { type: "fight", first: 0, second: 1 },
    ],
  },
};
