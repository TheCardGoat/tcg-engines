import type { CanonicalCardDefinition } from "../definition.ts";

/** Sacred Protector */
export const card: CanonicalCardDefinition = {
  id: "ven-129-166",
  printings: ["ven-129-166"],
  behavior: {
    effects: [],
    combatDamageCondition: {
      all: [
        "sourceAtBattlefield",
        { controlledCount: { kind: "unit", other: true, here: true, minimum: 1, maximum: 1 } },
      ],
    },
  },
};
