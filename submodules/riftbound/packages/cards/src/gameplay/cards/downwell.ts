import type { CanonicalCardDefinition } from "../definition.ts";

/** Downwell */
export const card: CanonicalCardDefinition = {
  id: "sfd-147-221",
  printings: ["sfd-147-221"],
  behavior: {
    effects: [{ type: "return", to: { all: { oneOf: [{ kind: "unit" }, { kind: "gear" }] } } }],
  },
};
