import type { CanonicalCardDefinition } from "../definition.ts";

/** Xin Zhao, Vigilant */
export const card: CanonicalCardDefinition = {
  id: "sfd-176-221",
  printings: ["sfd-176-221"],
  behavior: {
    effects: [],
    keywords: { tank: 1 },
    entersReadyIf: { controlledCount: { kind: "unit", other: true, atBase: true, minimum: 2 } },
  },
};
