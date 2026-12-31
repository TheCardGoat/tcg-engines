import type { CanonicalCardDefinition } from "../definition.ts";

/** Dominus */
export const card: CanonicalCardDefinition = {
  id: "ven-142-166",
  printings: ["ven-142-166"],
  behavior: {
    timing: "action",
    targets: [{ kind: "unit" }],
    effects: [
      { type: "modify", amount: { might: { target: 0 } }, to: { target: 0 } },
      {
        type: "grantActivated",
        to: { target: 0 },
        ability: {
          cost: { energy: 0, power: 2, domains: [] },
          effects: [{ type: "ready", to: "self" }],
        },
      },
    ],
  },
};
