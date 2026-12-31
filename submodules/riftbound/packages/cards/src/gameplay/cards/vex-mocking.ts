import type { CanonicalCardDefinition } from "../definition.ts";

/** Vex, Mocking */
export const card: CanonicalCardDefinition = {
  id: "unl-055-219",
  printings: ["unl-055-219", "unl-055a-219"],
  behavior: {
    effects: [],
    keywords: { shield: 1, tank: 1 },
    triggers: [
      {
        event: "stun",
        scope: "friendly",
        subject: { kind: "unit", relation: "enemy", battlefield: true },
        optional: true,
        effects: [{ type: "moveToEventLocation", to: "self" }],
      },
    ],
  },
};
