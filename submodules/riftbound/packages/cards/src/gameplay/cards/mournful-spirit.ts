import type { CanonicalCardDefinition } from "../definition.ts";

/** Mournful Spirit */
export const card: CanonicalCardDefinition = {
  id: "rad-126-167",
  printings: ["rad-126-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        deathknell: true,
        optional: true,
        targets: [{ oneOf: [{ kind: "unit" }, { kind: "gear" }], here: true }],
        effects: [{ type: "kill", to: { target: 0 } }],
      },
    ],
  },
};
