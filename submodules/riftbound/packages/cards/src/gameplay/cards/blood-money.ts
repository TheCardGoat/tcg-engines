import type { CanonicalCardDefinition } from "../definition.ts";
import { gold } from "../spiritforged-helpers.ts";

/** Blood Money */
export const card: CanonicalCardDefinition = {
  id: "sfd-162-221",
  printings: ["sfd-162-221"],
  behavior: {
    timing: "action",
    targets: [{ kind: "unit", battlefield: true, maxMight: 2 }],
    effects: [
      { type: "remember", key: "victim", from: { target: 0 } },
      { type: "kill", to: { target: 0 } },
      {
        type: "ifRemembered",
        key: "victim",
        controller: "self",
        effects: [gold(2)],
        otherwise: [gold()],
      },
    ],
  },
};
