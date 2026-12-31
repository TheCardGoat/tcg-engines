import type { CanonicalCardDefinition } from "../definition.ts";

/** Blast Cone */
export const card: CanonicalCardDefinition = {
  id: "unl-133-219",
  printings: ["unl-133-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        optional: true,
        targets: [{ kind: "unit", relation: "enemy" }],
        effects: [{ type: "move", to: { target: 0 }, choice: 0 }],
      },
      {
        event: "move",
        scope: "friendly",
        eventPlayer: "movementActor",
        subject: { kind: "unit", relation: "enemy" },
        optional: true,
        exhaust: true,
        effects: [{ type: "stun", to: "subject" }],
      },
    ],
  },
};
