import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Blade Dancer */
export const card: CanonicalCardDefinition = {
  id: "sfd-195-221",
  printings: ["sfd-195-221", "sfd-246-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "target",
        scope: "friendly",
        subject: { kind: "unit", zone: "board", relation: "friendly" },
        optional: true,
        exhaust: true,
        cost: { energy: 0, power: 1, domains: [] },
        effects: [{ type: "ready", to: "subject" }],
      },
      {
        event: "conquer",
        scope: "friendly",
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        effects: [{ type: "ready", to: "self" }],
      },
    ],
  },
};
