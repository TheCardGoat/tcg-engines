import type { CanonicalCardDefinition } from "../definition.ts";

/** Lilting Lullaby */
export const card: CanonicalCardDefinition = {
  id: "unl-190-219",
  printings: ["unl-190-219"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "spell" }],
    effects: [
      { type: "remember", key: "countered", from: { target: 0 } },
      { type: "counter", to: { target: 0 } },
      {
        type: "forbidPlay",
        spellsOnly: true,
        player: { remembered: "countered", who: "controller" },
      },
    ],
  },
};
