import type { CanonicalCardDefinition } from "../definition.ts";

/** Lux, Crownguard */
export const card: CanonicalCardDefinition = {
  id: "ogs-014-024",
  printings: ["ogs-014-024", "ven-sp6-006"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        timing: "reaction",
        effects: [{ type: "add", energy: 2, spellsOnly: true }],
      },
    ],
  },
};
