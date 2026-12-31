import type { CanonicalCardDefinition } from "../definition.ts";

/** Tomb-Raider Barbara */
export const card: CanonicalCardDefinition = {
  id: "ven-037-166",
  printings: ["ven-037-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        condition: { controlledCount: { kind: "rune", minimum: 7 } },
        targets: [{ kind: "gear", relation: "enemy" }],
        effects: [
          {
            type: "ifCard",
            to: { target: 0 },
            condition: "empowered",
            effects: [{ type: "disempower", to: { target: 0 } }],
            otherwise: [{ type: "kill", to: { target: 0 } }],
          },
        ],
      },
    ],
  },
};
