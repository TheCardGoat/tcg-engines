import type { CanonicalCardDefinition } from "../definition.ts";

/** Acceleration Gate */
export const card: CanonicalCardDefinition = {
  id: "ven-150-166",
  printings: ["ven-150-166"],
  behavior: {
    targets: [{ oneOf: [{ kind: "unit" }, { kind: "gear" }, { kind: "rune" }], min: 0, max: 4 }],
    effects: [{ type: "ready", to: { target: 0 } }],
  },
};
