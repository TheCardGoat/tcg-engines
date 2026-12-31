import type { CanonicalCardDefinition } from "../definition.ts";

/** Battlefield Armorer */
export const card: CanonicalCardDefinition = {
  id: "rad-130-167",
  printings: ["rad-130-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        scope: "friendly",
        subject: { kind: "gear", battlefield: true },
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        effects: [{ type: "return", to: { subjectIn: "trash" } }],
      },
    ],
  },
};
