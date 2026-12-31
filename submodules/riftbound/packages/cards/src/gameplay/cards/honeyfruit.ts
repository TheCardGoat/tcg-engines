import type { CanonicalCardDefinition } from "../definition.ts";

/** Honeyfruit */
export const card: CanonicalCardDefinition = {
  id: "unl-049-219",
  printings: ["unl-049-219"],
  behavior: {
    effects: [],
    keywords: { level: 1 },
    entersExhausted: true,
    activated: [
      { timing: "reaction", exhaust: true, effects: [{ type: "add", power: "universal" }] },
      {
        timing: "reaction",
        exhaust: true,
        condition: { minimumXp: 6 },
        effects: [{ type: "add", energy: 1, power: "universal" }],
      },
    ],
  },
};
