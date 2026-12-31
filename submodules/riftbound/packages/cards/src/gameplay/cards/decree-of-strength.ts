import type { CanonicalCardDefinition } from "../definition.ts";

/** Decree of Strength */
export const card: CanonicalCardDefinition = {
  id: "ven-085-166",
  printings: ["ven-085-166"],
  behavior: {
    targets: [{ kind: "player", relation: "enemy" }],
    effects: [
      {
        type: "selectCards",
        key: "mindCard",
        from: { hand: "opponent", domain: "mind", reveal: true },
        max: 1,
      },
      { type: "recycleCards", to: { selected: "mindCard" }, player: "opponent" },
    ],
  },
};
