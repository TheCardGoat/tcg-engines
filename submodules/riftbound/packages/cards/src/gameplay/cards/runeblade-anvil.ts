import type { CanonicalCardDefinition } from "../definition.ts";

/** Runeblade Anvil */
export const card: CanonicalCardDefinition = {
  id: "rad-012-167",
  printings: ["rad-012-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        additionalEvents: ["leaveBoard"],
        effects: [
          { type: "banishTop", amount: 1, remember: "anvilTop", playableUntilNextEnding: true },
        ],
      },
    ],
    activated: [
      {
        exhaust: true,
        cost: { energy: 2, power: 1, domains: ["fury"] },
        effects: [{ type: "kill", to: "self" }],
      },
    ],
  },
};
