import type { CanonicalCardDefinition } from "../definition.ts";
import { hunt } from "../unleashed-helpers.ts";

/** Hunter's Machete */
export const card: CanonicalCardDefinition = {
  id: "unl-096-219",
  printings: ["unl-096-219"],
  behavior: {
    effects: [],
    attachment: { keywords: { hunt: 1 } },
    activated: [
      {
        keyword: "equip",
        cost: { energy: 0, power: 1, domains: ["body"] },
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "attach", to: "self", unit: { target: 0 } }],
      },
    ],
  },
};
