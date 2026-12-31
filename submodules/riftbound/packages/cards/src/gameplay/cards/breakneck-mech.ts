import type { CanonicalCardDefinition } from "../definition.ts";

/** Breakneck Mech */
export const card: CanonicalCardDefinition = {
  id: "sfd-071-221",
  printings: ["sfd-071-221"],
  behavior: {
    effects: [],
    entersReadyIf: "otherFriendlyMech",
    taggedKeywords: { tag: "Mech", keywords: { deflect: 1, ganking: 1 } },
  },
};
