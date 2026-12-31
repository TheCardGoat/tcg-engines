import type { CanonicalCardDefinition } from "../definition.ts";

/** Shadows of the Past */
export const card: CanonicalCardDefinition = {
  id: "ven-103-166",
  printings: ["ven-103-166"],
  behavior: {
    targets: [{ kind: "unit", zone: "trash", min: 0, max: 2 }],
    effects: [{ type: "return", to: { target: 0 } }],
  },
};
