import type { CanonicalCardDefinition } from "../definition.ts";
import { repeatTwo } from "../unleashed-helpers.ts";

/** Existential Dread */
export const card: CanonicalCardDefinition = {
  id: "unl-134-219",
  printings: ["unl-134-219"],
  behavior: {
    timing: "action",
    repeat: repeatTwo,
    targets: [{ kind: "unit", relation: "enemy", attacking: true }],
    effects: [
      {
        type: "ifCard",
        to: { target: 0 },
        condition: "stunned",
        effects: [{ type: "return", to: { target: 0 } }],
        otherwise: [{ type: "stun", to: { target: 0 } }],
      },
    ],
  },
};
