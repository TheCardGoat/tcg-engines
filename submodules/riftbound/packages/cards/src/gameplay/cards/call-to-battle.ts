import type { CanonicalCardDefinition } from "../definition.ts";

/** Call to Battle */
export const card: CanonicalCardDefinition = {
  id: "unl-101-219",
  printings: ["unl-101-219"],
  behavior: {
    targets: [
      { kind: "unit", relation: "friendly" },
      { kind: "player", relation: "enemy" },
    ],
    effects: [
      { type: "move", to: { target: 0 }, choice: 0, restriction: "controlledBattlefield" },
      {
        type: "selectCards",
        key: "called-unit",
        player: { target: 1 },
        moveChoice: 0,
        from: { board: { kind: "unit", relation: "friendly" } },
        min: 1,
        max: 1,
      },
      { type: "move", to: { selected: "called-unit" }, choice: 0, player: { target: 1 } },
    ],
  },
};
