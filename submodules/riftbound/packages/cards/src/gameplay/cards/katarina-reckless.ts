import type { CanonicalCardDefinition } from "../definition.ts";

/** Katarina, Reckless */
export const card: CanonicalCardDefinition = {
  id: "unl-023-219",
  printings: ["unl-023-219"],
  behavior: {
    effects: [],
    triggers: [
      { event: "hide", scope: "friendly", effects: [{ type: "ready", to: "self" }] },
      {
        event: "play",
        scope: "friendly",
        subject: { card: true, fromHidden: true },
        targets: [{ kind: "unit", relation: "enemy" }],
        effects: [{ type: "damage", to: { target: 0 }, amount: 2 }],
      },
    ],
  },
};
