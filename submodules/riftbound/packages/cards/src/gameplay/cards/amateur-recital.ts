import type { CanonicalCardDefinition } from "../definition.ts";

/** Amateur Recital */
export const card: CanonicalCardDefinition = {
  id: "unl-207-219",
  printings: ["unl-207-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "hold",
        optional: true,
        targets: [{ kind: "unit", battlefield: true }],
        effects: [{ type: "moveToBase", to: { target: 0 } }],
      },
    ],
  },
};
