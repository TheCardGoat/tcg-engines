import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Blood Rose */
export const card: CanonicalCardDefinition = {
  id: "unl-109-219",
  printings: ["unl-109-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "unit" },
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        effects: [xp()],
      },
    ],
    activated: [
      {
        xpCost: 3,
        exhaust: true,
        targets: [{ kind: "unit" }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
    ],
  },
};
