import type { CanonicalCardDefinition } from "../definition.ts";

/** Dunebreaker */
export const card: CanonicalCardDefinition = {
  id: "sfd-027-221",
  printings: ["sfd-027-221"],
  behavior: {
    effects: [],
    entersReadyIf: { handSizeAtMost: 2 },
    triggers: [{ event: "hold", effects: [{ type: "draw", amount: 2 }] }],
  },
};
