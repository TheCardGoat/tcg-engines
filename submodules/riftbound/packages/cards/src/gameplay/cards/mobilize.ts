import type { CanonicalCardDefinition } from "../definition.ts";
import { channel, spell } from "../behaviors-helpers.ts";

/** Mobilize */
export const card: CanonicalCardDefinition = {
  id: "ogn-134-298",
  printings: ["ogn-134-298"],
  behavior: spell([channel()]),
};
