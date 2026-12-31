import type { CanonicalCardDefinition } from "../definition.ts";
import { flow } from "../vendetta-helpers.ts";

/** Iterative Design */
export const card: CanonicalCardDefinition = {
  id: "ven-051-166",
  printings: ["ven-051-166"],
  behavior: {
    ...flow({ energy: 2, power: 1, domains: ["mind"] }),
    effects: [{ type: "token", cardId: "token:mech", amount: 1, location: "choose" }],
  },
};
