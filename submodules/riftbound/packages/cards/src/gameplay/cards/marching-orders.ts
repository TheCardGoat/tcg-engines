import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, repeat } from "../spiritforged-helpers.ts";

/** Marching Orders */
export const card: CanonicalCardDefinition = {
  id: "sfd-114-221",
  printings: ["sfd-114-221"],
  behavior: {
    timing: "action",
    repeat: repeat(3),
    targets: [friendly, { kind: "unit", relation: "enemy", battlefield: true }],
    effects: [{ type: "fight", first: 0, second: 1 }],
  },
};
