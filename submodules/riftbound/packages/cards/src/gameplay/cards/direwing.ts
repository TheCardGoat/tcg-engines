import type { CanonicalCardDefinition } from "../definition.ts";

/** Direwing */
export const card: CanonicalCardDefinition = {
  id: "sfd-094-221",
  printings: ["sfd-094-221"],
  behavior: {
    effects: [],
    entersReadyIf: { controlledCount: { tag: "Dragon", other: true, minimum: 1 } },
  },
};
