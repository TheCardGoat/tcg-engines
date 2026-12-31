import type { CanonicalCardDefinition } from "../definition.ts";

/** Cursed Sarcophagus */
export const card: CanonicalCardDefinition = {
  id: "unl-148-219",
  printings: ["unl-148-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        effects: [
          {
            type: "banish",
            to: { all: { kind: "unit", zone: "trash", owner: "self" } },
            link: "sarcophagus",
          },
        ],
      },
    ],
    activated: [
      {
        exhaust: true,
        targets: [{ kind: "unit", zone: "banished", banishedWith: "sarcophagus" }],
        effects: [{ type: "playCard", to: { target: 0 } }],
      },
    ],
  },
};
