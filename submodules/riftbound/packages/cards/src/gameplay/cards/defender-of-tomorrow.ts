import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Defender of Tomorrow */
export const card: CanonicalCardDefinition = {
  id: "ven-149-166",
  printings: ["ven-149-166", "ven-194-166", "ven-194-star-166"],
  behavior: {
    effects: [],
    activated: [
      empowerAbility({ energy: 2, power: 2, domains: [] }),
      {
        cost: { energy: 1, power: 0, domains: [] },
        exhaust: true,
        targets: [{ kind: "gear" }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
    ],
    empoweredActivated: [
      {
        cost: { energy: 1, power: 0, domains: [] },
        exhaust: true,
        targets: [{ kind: "gear", min: 2, max: 2 }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
    ],
  },
};
