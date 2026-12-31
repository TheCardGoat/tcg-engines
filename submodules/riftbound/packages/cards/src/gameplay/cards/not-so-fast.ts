import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Not So Fast */
export const card: CanonicalCardDefinition = {
  id: "sfd-045-221",
  printings: ["sfd-045-221"],
  behavior: {
    timing: "reaction",
    targets: [
      {
        kind: "chain",
        relation: "enemy",
        chooses: { relation: "friendly", oneOf: [{ kind: "unit" }, { kind: "gear" }] },
      },
    ],
    effects: [{ type: "counter", to: { target: 0 } }],
  },
};
