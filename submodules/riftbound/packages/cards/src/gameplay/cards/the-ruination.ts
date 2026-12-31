import type { CanonicalCardDefinition } from "../definition.ts";

/** The Ruination */
export const card: CanonicalCardDefinition = {
  id: "unl-180-219",
  printings: ["unl-180-219"],
  behavior: { effects: [{ type: "kill", to: { all: { kind: "unit" } } }] },
};
