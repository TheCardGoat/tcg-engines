import type { CanonicalCardDefinition } from "../definition.ts";

/** Soul Harvest */
export const card: CanonicalCardDefinition = {
  id: "unl-159-219",
  printings: ["unl-159-219"],
  behavior: {
    targets: [{ kind: "unit", battlefield: true, maxMight: 3 }],
    effects: [{ type: "kill", to: { target: 0 } }],
  },
};
