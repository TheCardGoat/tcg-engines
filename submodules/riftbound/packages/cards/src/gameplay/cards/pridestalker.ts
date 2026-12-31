import type { CanonicalCardDefinition } from "../definition.ts";

/** Pridestalker */
export const card: CanonicalCardDefinition = {
  id: "unl-183-219",
  printings: ["unl-183-219", "unl-227-219", "unl-227-star-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "unit" },
        targets: [{ kind: "unit" }],
        effects: [{ type: "modify", amount: 1, to: { target: 0 } }],
      },
    ],
  },
};
