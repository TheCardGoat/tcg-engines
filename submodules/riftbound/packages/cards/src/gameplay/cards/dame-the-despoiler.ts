import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Dame the Despoiler */
export const card: CanonicalCardDefinition = {
  id: "ven-079-166",
  printings: ["ven-079-166"],
  behavior: {
    effects: [],
    activated: [empowerAbility({ energy: 5, power: 1, domains: ["body"] })],
    empoweredTriggers: (["attack", "defend"] as const).map((event) => ({
      event,
      targets: [{ kind: "unit", here: true }],
      effects: [
        { type: "increaseMightTo", amount: { might: { target: 0 } }, to: "self" },
        { type: "modify", amount: 1, to: "self" },
      ],
    })),
  },
};
