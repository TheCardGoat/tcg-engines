import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Taric, Protector */
export const card: CanonicalCardDefinition = {
  id: "ogn-074-298",
  printings: ["ogn-074-298"],
  behavior: { effects: [], keywords: { shield: 1, tank: 1 }, passive: "friendlyHereShield" },
};
