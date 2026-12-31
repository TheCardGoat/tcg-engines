import type { CanonicalCardDefinition } from "../definition.ts";

/** Vex, Apathetic */
export const card: CanonicalCardDefinition = {
  id: "unl-150-219",
  printings: ["unl-150-219", "unl-150a-219"],
  behavior: {
    effects: [],
    keywords: { deflect: 1 },
    triggers: [
      {
        event: "play",
        scope: "enemy",
        condition: "sourceAtBattlefield",
        subject: { kind: "unit" },
        effects: [
          { type: "stun", to: "subject" },
          { type: "forbidMove", to: "subject", player: "opponent" },
        ],
      },
    ],
  },
};
