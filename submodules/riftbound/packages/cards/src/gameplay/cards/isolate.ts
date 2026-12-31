import type { CanonicalCardDefinition } from "../definition.ts";

/** Isolate */
export const card: CanonicalCardDefinition = {
  id: "unl-124-219",
  printings: ["unl-124-219"],
  behavior: {
    targets: [{ kind: "unit", relation: "enemy", battlefield: true }],
    effects: [
      { type: "remember", key: "isolate", from: { target: 0 } },
      { type: "moveToBase", to: { target: 0 } },
      {
        type: "ifRemembered",
        key: "isolate",
        unitsAtLocation: { relation: "enemy", count: 1 },
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
