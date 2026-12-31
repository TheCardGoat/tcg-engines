import type { CanonicalCardDefinition } from "../definition.ts";

/** Decree of Unity */
export const card: CanonicalCardDefinition = {
  id: "ven-131-166",
  printings: ["ven-131-166"],
  behavior: {
    targets: [{ relation: "enemy", domain: "chaos", oneOf: [{ kind: "unit" }, { kind: "gear" }] }],
    effects: [{ type: "kill", to: { target: 0 } }],
  },
};
