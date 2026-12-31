import type { CanonicalCardDefinition } from "../definition.ts";

/** Forgotten Signpost */
export const card: CanonicalCardDefinition = {
  id: "unl-045-219",
  printings: ["unl-045-219"],
  behavior: {
    effects: [],
    activated: [
      {
        timing: "action",
        exhaust: true,
        cardCosts: [{ type: "exhaust", amount: 1, kinds: ["unit"], excludeTargets: true }],
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "moveToLocation", to: { target: 0 }, of: { paidCard: 0 } }],
      },
    ],
  },
};
