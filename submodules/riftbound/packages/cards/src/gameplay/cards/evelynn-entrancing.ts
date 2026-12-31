import type { CanonicalCardDefinition } from "../definition.ts";

/** Evelynn, Entrancing */
export const card: CanonicalCardDefinition = {
  id: "unl-141-219",
  printings: ["unl-141-219"],
  behavior: {
    effects: [],
    keywords: { hidden: 1, backline: 1 },
    triggers: [
      {
        event: "play",
        subject: { fromHidden: true },
        condition: "yourTurn",
        optional: true,
        targets: [{ kind: "unit", relation: "enemy", elsewhere: true }],
        effects: [{ type: "moveToLocation", to: { target: 0 }, of: "self", battlefieldOnly: true }],
      },
    ],
  },
};
