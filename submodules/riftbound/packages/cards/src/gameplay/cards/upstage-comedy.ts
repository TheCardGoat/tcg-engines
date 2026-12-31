import type { CanonicalCardDefinition } from "../definition.ts";
import { repeatTwo } from "../unleashed-helpers.ts";

/** Upstage Comedy */
export const card: CanonicalCardDefinition = {
  id: "unl-009-219",
  printings: ["unl-009-219"],
  behavior: {
    repeat: repeatTwo,
    targets: [{ kind: "unit" }],
    effects: [{ type: "ready", to: { target: 0 } }],
  },
};
