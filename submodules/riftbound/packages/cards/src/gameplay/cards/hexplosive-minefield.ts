import type { CanonicalCardDefinition } from "../definition.ts";

/** Hexplosive Minefield */
export const card: CanonicalCardDefinition = {
  id: "rad-142-167",
  printings: ["rad-142-167"],
  behavior: {
    timing: "action",
    targets: [
      { kind: "gear", relation: "friendly", token: true, name: "Bomb", min: 0, max: "any" },
    ],
    effects: [
      { type: "kill", to: { target: 0 }, remember: "mines" },
      {
        type: "delay",
        event: "end",
        ability: {
          effects: [
            {
              type: "token",
              cardId: "token:bomb",
              amount: { rememberedCount: "mines" },
              location: "choose",
              singleLocation: true,
            },
          ],
        },
      },
    ],
  },
};
