import type { CanonicalCardDefinition } from "../definition.ts";

/** Void Assault */
export const card: CanonicalCardDefinition = {
  id: "unl-202-219",
  printings: ["unl-202-219"],
  behavior: {
    targets: [
      { kind: "unit", relation: "friendly" },
      { kind: "unit", relation: "enemy" },
    ],
    effects: [
      { type: "move", to: { target: 0 }, choice: 0 },
      { type: "move", to: { target: 1 }, choice: 1 },
    ],
  },
};
