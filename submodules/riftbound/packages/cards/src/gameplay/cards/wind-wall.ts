import type { CanonicalCardDefinition } from "../definition.ts";
import { target, spell } from "../behaviors-helpers.ts";

/** Wind Wall */
export const card: CanonicalCardDefinition = {
  id: "ogn-064-298",
  printings: ["ogn-064-298"],
  behavior: spell([{ type: "counter", to: target }], [{ kind: "spell" }], "reaction"),
};
