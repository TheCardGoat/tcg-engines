import type { CanonicalCardDefinition } from "../definition.ts";
import { gold } from "../spiritforged-helpers.ts";

/** Bushwhack */
export const card: CanonicalCardDefinition = {
  id: "sfd-004-221",
  printings: ["sfd-004-221"],
  behavior: {
    keywords: { hidden: 1 },
    effects: [{ type: "enterReady", duration: "turn" }, gold()],
  },
};
