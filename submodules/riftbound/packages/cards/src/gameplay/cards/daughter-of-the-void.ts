import type { CanonicalCardDefinition } from "../definition.ts";

/** Daughter of the Void */
export const card: CanonicalCardDefinition = {
  id: "ogn-247-298",
  printings: ["ogn-247-298", "ogn-299-298", "ogn-299-star-298"],
  behavior: {
    effects: [],
    activated: [
      {
        timing: "reaction",
        exhaust: true,
        effects: [{ type: "add", power: "universal", spellsOnly: true }],
      },
    ],
  },
};
