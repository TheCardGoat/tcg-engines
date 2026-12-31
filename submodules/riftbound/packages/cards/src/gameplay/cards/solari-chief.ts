import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, trigger } from "../behaviors-helpers.ts";

/** Solari Chief */
export const card: CanonicalCardDefinition = {
  id: "ogn-225-298",
  printings: ["ogn-225-298"],
  behavior: trigger(
    "play",
    [
      {
        type: "ifCard",
        to: target,
        condition: "stunned",
        effects: [{ type: "kill", to: target }],
        otherwise: [{ type: "stun", to: target }],
      },
    ],
    [{ ...unit, relation: "enemy" }],
  ),
};
