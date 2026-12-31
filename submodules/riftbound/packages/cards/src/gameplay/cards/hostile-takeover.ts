import type { CanonicalCardDefinition } from "../definition.ts";

/** Hostile Takeover */
export const card: CanonicalCardDefinition = {
  id: "sfd-202-221",
  printings: ["sfd-202-221"],
  behavior: {
    timing: "normal",
    keywords: { hidden: 1 },
    targets: [{ kind: "unit", relation: "enemy", battlefield: true }],
    effects: [
      {
        type: "takeControl",
        to: { target: 0 },
        remember: "controlled",
        releaseAtEnd: { recall: true },
      },
      { type: "ready", to: { selected: "controlled" } },
    ],
  },
};
