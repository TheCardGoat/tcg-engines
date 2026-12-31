import type { CanonicalCardDefinition } from "../definition.ts";
import { spell } from "../behaviors-helpers.ts";

/** Thermo Beam */
export const card: CanonicalCardDefinition = {
  id: "ogn-022-298",
  printings: ["ogn-022-298"],
  behavior: spell([{ type: "kill", to: { all: { kind: "gear" } } }], [], "action"),
};
