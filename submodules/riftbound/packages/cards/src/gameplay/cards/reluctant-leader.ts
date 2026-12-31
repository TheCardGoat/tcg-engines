import type { CanonicalCardDefinition } from "../definition.ts";

/** Reluctant Leader */
export const card: CanonicalCardDefinition = {
  id: "ven-121-166",
  printings: ["ven-121-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "unit", other: true },
        effects: [{ type: "modify", to: "self", amount: 2 }],
      },
    ],
  },
};
