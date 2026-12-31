import type { CanonicalCardDefinition } from "../definition.ts";
import { trigger, keywords } from "../behaviors-helpers.ts";

/** Teemo, Scout */
export const card: CanonicalCardDefinition = {
  id: "ogn-197-298",
  printings: ["ogn-197-298", "ogn-197a-298"],
  behavior: {
    ...trigger("play", [{ type: "modify", amount: 3, to: "self" }]),
    keywords: { hidden: 1 },
  },
};
