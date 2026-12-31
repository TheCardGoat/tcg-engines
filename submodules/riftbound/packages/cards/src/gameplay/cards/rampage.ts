import type { CanonicalCardDefinition } from "../definition.ts";

/** Rampage */
export const card: CanonicalCardDefinition = {
  id: "ven-083-166",
  printings: ["ven-083-166"],
  behavior: {
    additionalCost: { power: 1 },
    targets: [
      { kind: "unit", relation: "friendly" },
      { kind: "unit", relation: "enemy" },
    ],
    effects: [{ type: "fight", first: 0, second: 1 }],
    additionalCostAbility: {
      targets: [
        { kind: "unit", relation: "friendly" },
        { kind: "unit", relation: "enemy" },
      ],
      effects: [
        { type: "modify", amount: 2, to: { target: 0 } },
        { type: "fight", first: 0, second: 1 },
      ],
    },
  },
};
