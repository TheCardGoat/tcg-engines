import type { CanonicalCardDefinition } from "../definition.ts";

/** Jayce, Brilliant Inventor */
export const card: CanonicalCardDefinition = {
  id: "ven-068-166",
  printings: ["ven-068-166", "ven-068a-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        optional: true,
        targets: [{ kind: "permanent", other: true, exhausted: true }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
      {
        event: "play",
        scope: "friendly",
        firstNonTokenGearPlay: true,
        optional: true,
        targets: [{ kind: "permanent", other: true, exhausted: true }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
    ],
  },
};
