import type { CanonicalCardDefinition } from "../definition.ts";
import { repeatTwo, inspectUnit } from "../unleashed-helpers.ts";

/** Double Trouble */
export const card: CanonicalCardDefinition = {
  id: "unl-032-219",
  printings: ["unl-032-219"],
  behavior: {
    repeat: repeatTwo,
    effects: [inspectUnit, { type: "recycleCards", to: { selected: "unitLook" } }],
  },
};
