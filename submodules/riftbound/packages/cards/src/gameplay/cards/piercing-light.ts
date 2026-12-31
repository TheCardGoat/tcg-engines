import type { CanonicalCardDefinition } from "../definition.ts";
import { repeat } from "../spiritforged-helpers.ts";

/** Piercing Light */
export const card: CanonicalCardDefinition = {
  id: "sfd-023-221",
  printings: ["sfd-023-221"],
  behavior: {
    repeat: repeat(2, 1, ["fury"]),
    targets: [
      { kind: "unit", battlefield: true },
      { kind: "unit", min: 0, differentFrom: 0 },
    ],
    effects: [
      { type: "damage", amount: 2, to: { target: 0 } },
      { type: "damage", amount: 2, to: { target: 1 } },
    ],
  },
};
