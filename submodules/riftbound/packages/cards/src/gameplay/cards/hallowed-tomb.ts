import type { CanonicalCardDefinition } from "../definition.ts";

/** Hallowed Tomb */
export const card: CanonicalCardDefinition = {
  id: "ogn-281-298",
  printings: ["ogn-281-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "hold",
        optional: true,
        targets: [{ kind: "unit", zone: "trash", owner: "self", chosenChampion: true }],
        effects: [{ type: "returnChampion", to: { target: 0 } }],
      },
    ],
  },
};
