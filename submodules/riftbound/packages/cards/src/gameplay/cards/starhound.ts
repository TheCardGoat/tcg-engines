import type { CanonicalCardDefinition } from "../definition.ts";

/** Starhound */
export const card: CanonicalCardDefinition = {
  id: "unl-167-219",
  printings: ["unl-167-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [
          {
            kind: "card",
            zone: "trash",
            owner: "self",
            oneOf: ["Bird", "Cat", "Dog", "Poro"].map((tag) => ({ tag, zone: "trash" }) as const),
          },
        ],
        effects: [{ type: "return", to: { target: 0 } }],
      },
    ],
  },
};
