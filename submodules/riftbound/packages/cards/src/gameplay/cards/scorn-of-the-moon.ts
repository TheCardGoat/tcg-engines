import type { CanonicalCardDefinition } from "../definition.ts";

/** Scorn of the Moon */
export const card: CanonicalCardDefinition = {
  id: "unl-197-219",
  printings: ["unl-197-219", "unl-234-219", "unl-234-star-219"],
  behavior: {
    effects: [],
    activated: [
      { timing: "reaction", exhaust: true, effects: [{ type: "add", showdownEnergy: 1 }] },
    ],
  },
};
