import type { CanonicalCardDefinition } from "../definition.ts";

/** Square Up */
export const card: CanonicalCardDefinition = {
  id: "unl-017-219",
  printings: ["unl-017-219"],
  behavior: {
    repeat: [
      { cost: { energy: 0, power: 0, domains: [] }, cardCosts: [{ type: "discard", amount: 1 }] },
    ],
    targets: [{ kind: "unit" }],
    effects: [{ type: "keyword", keyword: "assault", amount: 4, to: { target: 0 } }],
  },
};
