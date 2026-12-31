import type { CanonicalCardDefinition } from "../definition.ts";
import { draw } from "../behaviors-helpers.ts";

/** Mushroom Pouch */
export const card: CanonicalCardDefinition = {
  id: "ogn-101-298",
  printings: ["ogn-101-298"],
  behavior: {
    effects: [],
    triggers: [{ event: "begin", condition: "hiddenAtBattlefield", effects: [draw()] }],
  },
};
