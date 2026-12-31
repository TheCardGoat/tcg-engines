import type { CanonicalCardDefinition } from "../definition.ts";

/** Decree of Focus */
export const card: CanonicalCardDefinition = {
  id: "ven-040-166",
  printings: ["ven-040-166"],
  behavior: {
    timing: "reaction",
    targets: [
      {
        kind: "unit",
        relation: "friendly",
        oneOf: [
          { inCombatWith: { kind: "unit", relation: "enemy", domain: "fury" } },
          { chosenBySpell: { relation: "enemy", domain: "fury" } },
        ],
      },
    ],
    effects: [{ type: "modify", to: { target: 0 }, amount: 4 }],
  },
};
