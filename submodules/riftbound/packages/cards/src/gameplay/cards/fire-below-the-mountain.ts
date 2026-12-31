import type { CanonicalCardDefinition } from "../definition.ts";

/** Fire Below the Mountain */
export const card: CanonicalCardDefinition = {
  id: "sfd-189-221",
  printings: ["sfd-189-221", "sfd-244-221"],
  behavior: {
    effects: [],
    activated: [
      {
        timing: "reaction",
        exhaust: true,
        effects: [{ type: "add", power: "universal", gearOnly: true }],
      },
    ],
  },
};
