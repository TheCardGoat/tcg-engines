import type { CanonicalCardDefinition } from "../definition.ts";

/** Mask Mother */
export const card: CanonicalCardDefinition = {
  id: "ven-094-166",
  printings: ["ven-094-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "discard",
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "modify", to: { target: 0 }, amount: 2 }],
      },
    ],
  },
};
