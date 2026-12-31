import type { CanonicalCardDefinition } from "../definition.ts";

/** Gold */
export const card: CanonicalCardDefinition = {
  id: "sfd-t03",
  printings: ["sfd-t03", "unl-t05"],
  behavior: {
    effects: [],
    activated: [
      {
        timing: "reaction",
        exhaust: true,
        cardCosts: [{ type: "kill", amount: 1, self: true }],
        effects: [{ type: "add", power: "universal" }],
      },
    ],
  },
};
