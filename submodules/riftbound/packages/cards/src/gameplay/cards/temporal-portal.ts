import type { CanonicalCardDefinition } from "../definition.ts";
import { repeat } from "../spiritforged-helpers.ts";

/** Temporal Portal */
export const card: CanonicalCardDefinition = {
  id: "sfd-078-221",
  printings: ["sfd-078-221"],
  behavior: {
    effects: [],
    activated: [
      {
        cost: { energy: 0, power: 1, domains: [] },
        exhaust: true,
        effects: [{ type: "nextSpell", repeat: true }],
      },
    ],
  },
};
