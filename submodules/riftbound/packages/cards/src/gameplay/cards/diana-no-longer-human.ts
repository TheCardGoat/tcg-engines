import type { CanonicalCardDefinition } from "../definition.ts";

/** Diana, No Longer Human */
export const card: CanonicalCardDefinition = {
  id: "unl-149-219",
  printings: ["unl-149-219", "unl-149a-219", "ven-183-166"],
  behavior: {
    effects: [],
    keywords: { ambush: 1 },
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "spell" },
        effects: [{ type: "modify", amount: 2, to: "self" }],
      },
    ],
  },
};
