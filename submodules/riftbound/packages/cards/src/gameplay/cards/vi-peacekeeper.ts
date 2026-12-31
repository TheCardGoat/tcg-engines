import type { CanonicalCardDefinition } from "../definition.ts";

/** Vi, Peacekeeper */
export const card: CanonicalCardDefinition = {
  id: "unl-176-219",
  printings: ["unl-176-219", "unl-176a-219"],
  behavior: {
    effects: [],
    keywords: { ambush: 1 },
    triggers: [
      {
        event: "attack",
        targets: [{ kind: "unit", relation: "enemy", here: true }],
        effects: [{ type: "stun", to: { target: 0 } }],
      },
    ],
  },
};
