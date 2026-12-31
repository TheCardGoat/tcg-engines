import type { CanonicalCardDefinition } from "../definition.ts";

/** Ancient Henge */
export const card: CanonicalCardDefinition = {
  id: "sfd-117-221",
  printings: ["sfd-117-221"],
  behavior: {
    effects: [],
    activated: [
      {
        timing: "reaction",
        exhaust: true,
        effects: [
          { type: "payEnergy", key: "conversion" },
          { type: "add", power: "universal", amount: { paid: "conversion" } },
        ],
      },
    ],
  },
};
