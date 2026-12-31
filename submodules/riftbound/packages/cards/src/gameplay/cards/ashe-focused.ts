import type { CanonicalCardDefinition } from "../definition.ts";

/** Ashe, Focused */
export const card: CanonicalCardDefinition = {
  id: "unl-169-219",
  printings: ["unl-169-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ kind: "player", relation: "enemy" }],
        effects: [
          { type: "revealHand", player: { target: 0 } },
          {
            type: "selectCards",
            key: "asheCaptive",
            from: { hand: "opponent" },
            public: true,
            min: 1,
            max: 1,
          },
          { type: "banish", to: { selected: "asheCaptive" }, link: "asheCaptive" },
          {
            type: "ifCount",
            of: { banishedWith: "asheCaptive" },
            count: 1,
            atLeast: true,
            effects: [
              {
                type: "delay",
                event: "hold",
                eventPlayer: "opponent",
                once: true,
                ability: { effects: [{ type: "return", to: { banishedWith: "asheCaptive" } }] },
              },
            ],
          },
        ],
      },
    ],
  },
};
