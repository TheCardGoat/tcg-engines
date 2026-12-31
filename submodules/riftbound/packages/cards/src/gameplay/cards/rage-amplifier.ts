import type { CanonicalCardDefinition } from "../definition.ts";

/** Rage Amplifier */
export const card: CanonicalCardDefinition = {
  id: "ven-018-166",
  printings: ["ven-018-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "empower",
        cost: { energy: 6, power: 1, domains: ["fury"] },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    unitAura: { might: 1, conditionalMight: [{ condition: "sourceEmpowered", amount: 1 }] },
  },
};
