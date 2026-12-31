import type { CanonicalCardDefinition } from "../definition.ts";
import { repeatTwo } from "../unleashed-helpers.ts";

/** Downstage Dramatics */
export const card: CanonicalCardDefinition = {
  id: "unl-061-219",
  printings: ["unl-061-219"],
  behavior: { timing: "reaction", repeat: repeatTwo, effects: [{ type: "draw", amount: 1 }] },
};
