import type { CanonicalCardDefinition } from "../definition.ts";

/** Heroic Charge */
export const card: CanonicalCardDefinition = {
  id: "unl-155-219",
  printings: ["unl-155-219"],
  behavior: {
    timing: "action",
    targets: [
      { kind: "unit", relation: "friendly" },
      { kind: "unit", relation: "enemy", atTargetLocation: 0 },
    ],
    effects: [
      { type: "modify", to: { target: 0 }, amount: 1 },
      { type: "stun", to: { target: 1 } },
    ],
  },
};
