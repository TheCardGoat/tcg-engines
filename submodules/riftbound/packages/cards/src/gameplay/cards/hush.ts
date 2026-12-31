import type { CanonicalCardDefinition } from "../definition.ts";

/** Hush */
export const card: CanonicalCardDefinition = {
  id: "rad-041-167",
  printings: ["rad-041-167"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "spell", minPower: 2 }],
    effects: [{ type: "counter", to: { target: 0 } }],
  },
};
