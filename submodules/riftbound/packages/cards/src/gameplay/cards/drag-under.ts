import type { CanonicalCardDefinition } from "../definition.ts";

/** Drag Under */
export const card: CanonicalCardDefinition = {
  id: "sfd-164-221",
  printings: ["sfd-164-221"],
  behavior: {
    timing: "action",
    discount: "outsideHand2",
    targets: [{ kind: "unit", battlefield: true }],
    effects: [{ type: "kill", to: { target: 0 } }],
  },
};
