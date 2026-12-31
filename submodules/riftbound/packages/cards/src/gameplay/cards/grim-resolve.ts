import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Grim Resolve */
export const card: CanonicalCardDefinition = {
  id: "unl-095-219",
  printings: ["unl-095-219"],
  behavior: {
    timing: "action",
    targets: [{ kind: "unit", relation: "friendly" }],
    effects: [
      { type: "modify", amount: 3, to: { target: 0 } },
      { type: "delay", event: "winCombat", to: { target: 0 }, ability: { effects: [xp(2)] } },
    ],
  },
};
