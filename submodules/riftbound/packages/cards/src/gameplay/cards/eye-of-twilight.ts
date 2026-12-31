import type { CanonicalCardDefinition } from "../definition.ts";

/** Eye of Twilight */
export const card: CanonicalCardDefinition = {
  id: "ven-147-166",
  printings: ["ven-147-166", "ven-193-166", "ven-193-star-166"],
  behavior: {
    effects: [],
    activated: [
      {
        timing: "action",
        exhaust: true,
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "keyword", to: { target: 0 }, keyword: "tank", amount: 1 }],
      },
    ],
  },
};
