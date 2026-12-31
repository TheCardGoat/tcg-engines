import type { CanonicalCardDefinition } from "../definition.ts";

/** Smoke and Mirrors */
export const card: CanonicalCardDefinition = {
  id: "unl-083-219",
  printings: ["unl-083-219"],
  behavior: {
    timing: "action",
    keywords: { hidden: 1 },
    targets: [
      { kind: "unit", relation: "friendly" },
      { kind: "unit", relation: "friendly", differentLocationFrom: 0 },
    ],
    effects: [
      {
        type: "ifCard",
        to: { target: 0 },
        condition: { keyword: "temporary" },
        effects: [{ type: "exchangeLocations", first: { target: 0 }, second: { target: 1 } }],
        otherwise: [
          {
            type: "ifCard",
            to: { target: 1 },
            condition: { keyword: "temporary" },
            effects: [{ type: "exchangeLocations", first: { target: 0 }, second: { target: 1 } }],
          },
        ],
      },
      { type: "draw", amount: 1 },
    ],
  },
};
