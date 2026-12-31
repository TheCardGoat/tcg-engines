import type { CanonicalCardDefinition } from "../definition.ts";

/** Cataclysmic Duel */
export const card: CanonicalCardDefinition = {
  id: "ven-090-166",
  printings: ["ven-090-166"],
  behavior: {
    effects: [
      {
        type: "selectCards",
        player: "turnPlayer",
        key: "duelFirst",
        from: { board: { kind: "unit", relation: "friendly" } },
        min: 1,
        max: 1,
      },
      {
        type: "selectCards",
        player: "nextTurnPlayer",
        key: "duelSecond",
        from: { board: { kind: "unit", relation: "friendly" } },
        min: 1,
        max: 1,
      },
      { type: "kill", to: { all: { kind: "unit" }, exceptSelected: ["duelFirst", "duelSecond"] } },
    ],
  },
};
