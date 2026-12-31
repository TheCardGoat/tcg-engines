import type { CanonicalCardDefinition } from "../definition.ts";

/** Clash of Giants */
export const card: CanonicalCardDefinition = {
  id: "unl-110-219",
  printings: ["unl-110-219"],
  behavior: {
    targets: [{ kind: "unit" }, { kind: "unit", differentFrom: 0 }],
    effects: [{ type: "fight", first: 0, second: 1 }],
  },
};
