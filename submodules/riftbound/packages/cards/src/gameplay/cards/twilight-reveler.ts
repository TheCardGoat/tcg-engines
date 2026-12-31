import type { CanonicalCardDefinition } from "../definition.ts";

/** Twilight Reveler */
export const card: CanonicalCardDefinition = {
  id: "ven-020-166",
  printings: ["ven-020-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "attack",
        targets: [{ kind: "unit", relation: "friendly", other: true }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
    ],
  },
};
