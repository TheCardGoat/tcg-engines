import type { CanonicalCardDefinition } from "../definition.ts";

/** Arena Kingpin */
export const card: CanonicalCardDefinition = {
  id: "unl-001-219",
  printings: ["unl-001-219"],
  behavior: {
    effects: [],
    entersReady: true,
    activated: [
      {
        exhaust: true,
        targets: [{ kind: "unit" }],
        effects: [{ type: "modify", to: { target: 0 }, amount: 3 }],
      },
    ],
  },
};
