import type { CanonicalCardDefinition } from "../definition.ts";

/** Thrill of the Hunt */
export const card: CanonicalCardDefinition = {
  id: "unl-184-219",
  printings: ["unl-184-219"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "unit", relation: "friendly" }],
    effects: [
      {
        type: "playCard",
        to: { target: 0 },
        banishFirst: true,
        controller: "owner",
        ignoreCost: "base",
        location: "battlefield",
      },
    ],
  },
};
