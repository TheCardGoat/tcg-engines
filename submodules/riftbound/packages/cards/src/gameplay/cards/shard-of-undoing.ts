import type { CanonicalCardDefinition } from "../definition.ts";
import { sacrifice } from "../unleashed-helpers.ts";

/** Shard of Undoing */
export const card: CanonicalCardDefinition = {
  id: "unl-174-219",
  printings: ["unl-174-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        scope: "friendly",
        subject: { kind: "unit" },
        firstFriendlyBeginningDeath: true,
        effects: sacrifice("opponent"),
      },
    ],
  },
};
