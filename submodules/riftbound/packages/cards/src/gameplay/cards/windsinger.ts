import type { CanonicalCardDefinition } from "../definition.ts";

/** Windsinger */
export const card: CanonicalCardDefinition = {
  id: "sfd-138-221",
  printings: ["sfd-138-221"],
  behavior: {
    effects: [],
    keywords: { hidden: 1 },
    triggers: [
      {
        event: "play",
        optional: true,
        targets: [{ kind: "unit", other: true, battlefield: true, maxMight: 3 }],
        effects: [{ type: "return", to: { target: 0 } }],
      },
    ],
  },
};
