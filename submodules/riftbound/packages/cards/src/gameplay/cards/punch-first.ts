import type { CanonicalCardDefinition } from "../definition.ts";

/** Punch First */
export const card: CanonicalCardDefinition = {
  id: "sfd-097-221",
  printings: ["sfd-097-221"],
  behavior: {
    timing: "action",
    targets: [{ kind: "unit" }],
    effects: [{ type: "modify", to: { target: 0 }, amount: 5 }],
  },
};
