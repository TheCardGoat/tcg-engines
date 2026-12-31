import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Demacian Diplomat */
export const card: CanonicalCardDefinition = {
  id: "unl-092-219",
  printings: ["unl-092-219"],
  behavior: { effects: [], triggers: [{ event: "play", effects: [xp()] }] },
};
