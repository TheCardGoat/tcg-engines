import type { CanonicalCardDefinition } from "../definition.ts";
import { sprite } from "../unleashed-helpers.ts";

/** Sprite Burst */
export const card: CanonicalCardDefinition = {
  id: "unl-069-219",
  printings: ["unl-069-219"],
  behavior: { effects: [sprite("choose", 2)] },
};
