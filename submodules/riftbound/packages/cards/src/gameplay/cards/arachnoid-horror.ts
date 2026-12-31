import type { CanonicalCardDefinition } from "../definition.ts";
import { hunt } from "../unleashed-helpers.ts";

/** Arachnoid Horror */
export const card: CanonicalCardDefinition = {
  id: "unl-117-219",
  printings: ["unl-117-219"],
  behavior: {
    ...hunt(2),
    playLocation: "enemyAlone",
    passive: "enemyAloneUnits",
  },
};
