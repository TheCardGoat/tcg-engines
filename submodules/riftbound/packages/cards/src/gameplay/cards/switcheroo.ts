import type { CanonicalCardDefinition } from "../definition.ts";

/** Switcheroo */
export const card: CanonicalCardDefinition = {
  id: "sfd-145-221",
  printings: ["sfd-145-221"],
  behavior: {
    timing: "action",
    keywords: { hidden: 1 },
    targets: [
      { kind: "unit", battlefield: true },
      { kind: "unit", battlefield: true, differentFrom: 0 },
    ],
    targetGroups: [{ targets: [0, 1], sameLocation: true }],
    effects: [{ type: "swapMight", first: { target: 0 }, second: { target: 1 } }],
  },
};
