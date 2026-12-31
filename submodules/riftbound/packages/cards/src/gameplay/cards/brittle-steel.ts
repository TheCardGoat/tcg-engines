import type { CanonicalCardDefinition } from "../definition.ts";
import { flow } from "../vendetta-helpers.ts";

/** Brittle Steel */
export const card: CanonicalCardDefinition = {
  id: "ven-003-166",
  printings: ["ven-003-166"],
  behavior: {
    ...flow({ energy: 4, power: 1, domains: ["fury"] }),
    targets: [{ kind: "gear" }],
    effects: [{ type: "kill", to: { target: 0 } }],
  },
};
