import type { CanonicalCardDefinition } from "../definition.ts";
import { repeat } from "../spiritforged-helpers.ts";

/** Thwonk! */
export const card: CanonicalCardDefinition = {
  id: "sfd-040-221",
  printings: ["sfd-040-221"],
  behavior: {
    timing: "action",
    repeat: repeat(2),
    targets: [{ kind: "unit", attacking: true }],
    effects: [{ type: "stun", to: { target: 0 } }],
  },
};
