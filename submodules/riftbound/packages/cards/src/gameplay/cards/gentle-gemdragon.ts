import type { CanonicalCardDefinition } from "../definition.ts";

/** Gentle Gemdragon */
export const card: CanonicalCardDefinition = {
  id: "unl-104-219",
  printings: ["unl-104-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ kind: "rune", min: 0, max: 2 }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
      {
        event: "play",
        scope: "friendly",
        subject: { tag: "Dragon", other: true },
        targets: [{ kind: "rune", min: 0, max: 2 }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
    ],
  },
};
