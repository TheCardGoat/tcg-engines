import type { CanonicalCardDefinition } from "../definition.ts";

/** Patched Porobot */
export const card: CanonicalCardDefinition = {
  id: "ven-058-166",
  printings: ["ven-058-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        condition: { controlledCount: { kind: "gear", other: true, minimum: 3 } },
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
