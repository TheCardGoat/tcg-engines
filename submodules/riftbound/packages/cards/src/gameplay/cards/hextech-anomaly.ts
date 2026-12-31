import type { CanonicalCardDefinition } from "../definition.ts";

/** Hextech Anomaly */
export const card: CanonicalCardDefinition = {
  id: "sfd-083-221",
  printings: ["sfd-083-221"],
  behavior: {
    effects: [],
    activated: [
      {
        timing: "reaction",
        exhaust: true,
        effects: [
          { type: "payPower", key: "conversion" },
          { type: "add", energy: { paid: "conversion" } },
        ],
      },
    ],
  },
};
