import type { CanonicalCardDefinition } from "../definition.ts";

/** Deadly Flourish */
export const card: CanonicalCardDefinition = {
  id: "unl-073-219",
  printings: ["unl-073-219"],
  behavior: {
    targets: [{ kind: "unit", relation: "enemy" }],
    effects: [
      { type: "damage", amount: 3, to: { target: 0 } },
      {
        type: "delay",
        event: "death",
        to: { target: 0 },
        once: true,
        ability: {
          effects: [
            { type: "token", cardId: "unl-t05", amount: 1, location: "base", exhausted: true },
          ],
        },
      },
    ],
  },
};
