import type { CanonicalCardDefinition } from "../definition.ts";

/** Azir, Sovereign */
export const card: CanonicalCardDefinition = {
  id: "sfd-177-221",
  printings: ["sfd-177-221", "sfd-177a-221"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1 },
    triggers: [
      {
        event: "attack",
        optional: true,
        targets: [{ kind: "unit", relation: "friendly", token: true, min: 0, max: "any" }],
        effects: [{ type: "moveToSourceBattlefield", to: { target: 0 } }],
      },
    ],
  },
};
