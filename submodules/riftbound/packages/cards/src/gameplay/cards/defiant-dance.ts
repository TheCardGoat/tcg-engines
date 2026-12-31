import type { CanonicalCardDefinition } from "../definition.ts";

/** Defiant Dance */
export const card: CanonicalCardDefinition = {
  id: "sfd-196-221",
  printings: ["sfd-196-221"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "unit" }, { kind: "unit", differentFrom: 0 }],
    effects: [
      { type: "modify", to: { target: 0 }, amount: 2 },
      { type: "modify", to: { target: 1 }, amount: -2 },
    ],
  },
};
