import type { CanonicalCardDefinition } from "../definition.ts";

/** Diana, Lunari */
export const card: CanonicalCardDefinition = {
  id: "unl-079-219",
  printings: ["unl-079-219", "unl-079a-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "showdown",
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        effects: [
          { type: "predict" },
          {
            type: "inspectDeck",
            amount: 1,
            reveal: true,
            remainder: "diana-top",
            select: { kind: "spell", destination: "draw" },
          },
        ],
      },
    ],
  },
};
