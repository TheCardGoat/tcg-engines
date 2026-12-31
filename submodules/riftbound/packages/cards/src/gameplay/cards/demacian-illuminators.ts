import type { CanonicalCardDefinition } from "../definition.ts";

/** Demacian Illuminators */
export const card: CanonicalCardDefinition = {
  id: "rad-131-167",
  printings: ["rad-131-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        scope: "friendly",
        subject: { kind: "unit" },
        oncePerEvent: true,
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "buff", to: { target: 0 } }],
      },
    ],
  },
};
