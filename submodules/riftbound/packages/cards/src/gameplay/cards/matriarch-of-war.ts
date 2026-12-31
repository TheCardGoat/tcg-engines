import type { CanonicalCardDefinition } from "../definition.ts";

/** Matriarch of War */
export const card: CanonicalCardDefinition = {
  id: "ven-153-166",
  printings: ["ven-153-166", "ven-196-166", "ven-196-star-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "empower",
        scope: "friendly",
        subject: { other: true },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    activated: [
      {
        exhaust: true,
        cost: { energy: 0, power: 1, domains: [] },
        cardCosts: [{ type: "disempower", amount: 1, self: true }],
        targets: [{ kind: "unit" }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
    ],
  },
};
