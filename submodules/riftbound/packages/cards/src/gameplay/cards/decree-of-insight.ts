import type { CanonicalCardDefinition } from "../definition.ts";

/** Decree of Insight */
export const card: CanonicalCardDefinition = {
  id: "ven-061-166",
  printings: ["ven-061-166"],
  behavior: {
    timing: "reaction",
    ignoreDeflectCost: true,
    targets: [{ kind: "unit", relation: "enemy", domain: "body" }],
    effects: [{ type: "modify", amount: -5, to: { target: 0 } }],
  },
};
