import type { CanonicalCardDefinition } from "../definition.ts";

/** Riven, Deserter */
export const card: CanonicalCardDefinition = {
  id: "rad-114-167",
  printings: ["rad-114-167", "rad-114a-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "exhaust",
        scope: "friendly",
        subject: { kind: "unit", other: true },
        effects: [{ type: "modify", amount: 1, to: "self" }],
      },
    ],
    activated: [
      {
        oncePerTurn: true,
        cardCosts: [{ type: "exhaust", amount: 1, kinds: ["unit"] }],
        targets: [{ kind: "unit" }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
    ],
  },
};
