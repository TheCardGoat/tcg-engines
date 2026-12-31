import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Gardens of Becoming */
export const card: CanonicalCardDefinition = {
  id: "unl-213-219",
  printings: ["unl-213-219"],
  behavior: {
    effects: [],
    unitAbilities: [{ exhaust: true, effects: [xp()] }],
  },
};
