import type { CanonicalCardDefinition } from "../definition.ts";

/** Burn Away */
export const card: CanonicalCardDefinition = {
  id: "rad-124-167",
  printings: ["rad-124-167"],
  behavior: {
    targets: [{ oneOf: [{ kind: "unit", maxMight: 3 }, { kind: "gear" }] }],
    effects: [
      { type: "banish", to: { target: 0 } },
      { type: "burn", amount: 2 },
    ],
  },
};
