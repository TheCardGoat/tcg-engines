import type { CanonicalCardDefinition } from "../definition.ts";

/** Lillia, Protector of Dreams */
export const card: CanonicalCardDefinition = {
  id: "unl-058-219",
  printings: ["unl-058-219", "unl-058a-219"],
  behavior: {
    effects: [],
    unitAura: { token: true, keywords: { tank: 1 } },
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "unit", token: true },
        effects: [{ type: "modify", to: "self", amount: 1 }],
      },
    ],
  },
};
