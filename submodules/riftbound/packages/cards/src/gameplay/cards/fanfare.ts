import type { CanonicalCardDefinition } from "../definition.ts";

/** Fanfare */
export const card: CanonicalCardDefinition = {
  id: "rad-047-167",
  printings: ["rad-047-167"],
  behavior: {
    effects: [
      {
        type: "delay",
        event: "play",
        occurrences: 3,
        filter: { kind: "unit", relation: "friendly" },
        ability: { effects: [{ type: "draw", amount: 1 }] },
      },
    ],
  },
};
