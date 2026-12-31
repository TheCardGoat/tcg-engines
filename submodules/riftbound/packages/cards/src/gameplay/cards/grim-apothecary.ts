import type { CanonicalCardDefinition } from "../definition.ts";

/** Grim Apothecary */
export const card: CanonicalCardDefinition = {
  id: "unl-021-219",
  printings: ["unl-021-219"],
  behavior: {
    effects: [],
    keywords: { ambush: 1 },
    triggers: [
      {
        event: "play",
        targets: [{ kind: "unit", relation: "friendly", battlefield: true, min: 0, max: 1 }],
        effects: [{ type: "return", to: { target: 0 } }],
      },
    ],
  },
};
