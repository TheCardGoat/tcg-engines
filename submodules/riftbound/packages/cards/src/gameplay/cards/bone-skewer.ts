import type { CanonicalCardDefinition } from "../definition.ts";

/** Bone Skewer */
export const card: CanonicalCardDefinition = {
  id: "unl-139-219",
  printings: ["unl-139-219"],
  behavior: {
    keywords: { hidden: 1 },
    targets: [{ kind: "battlefield" }],
    effects: [
      { type: "revealHand", player: "opponent" },
      {
        type: "selectCards",
        key: "skewered",
        from: { hand: "opponent", kind: "unit" },
        public: true,
        min: 0,
        max: 1,
      },
      {
        type: "playCard",
        to: { selected: "skewered" },
        controller: "owner",
        ignoreCost: "all",
        battlefieldTarget: 0,
        afterPlay: { effects: [{ type: "stun", to: "subject" }] },
      },
    ],
  },
};
