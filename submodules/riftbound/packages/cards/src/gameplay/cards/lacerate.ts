import type { CanonicalCardDefinition } from "../definition.ts";
import { flow } from "../vendetta-helpers.ts";

/** Lacerate */
export const card: CanonicalCardDefinition = {
  id: "ven-127-166",
  printings: ["ven-127-166"],
  behavior: {
    ...flow({ energy: 4, power: 2, domains: ["order"] }),
    targets: [{ kind: "unit" }],
    effects: [
      { type: "disempower", to: { target: 0 } },
      {
        type: "ifCard",
        to: { target: 0 },
        condition: { maxMight: 3 },
        effects: [{ type: "kill", to: { target: 0 } }],
      },
    ],
  },
};
