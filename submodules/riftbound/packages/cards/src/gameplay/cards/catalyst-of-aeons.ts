import type { CanonicalCardDefinition } from "../definition.ts";
import { channel, spell } from "../behaviors-helpers.ts";

/** Catalyst of Aeons */
export const card: CanonicalCardDefinition = {
  id: "ogn-138-298",
  printings: ["ogn-138-298"],
  behavior: spell([channel(2)]),
};
