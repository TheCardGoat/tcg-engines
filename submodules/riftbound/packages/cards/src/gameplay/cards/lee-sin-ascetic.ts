import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Lee Sin, Ascetic */
export const card: CanonicalCardDefinition = {
  id: "ogn-078-298",
  printings: ["ogn-078-298", "ogn-078a-298"],
  behavior: {
    effects: [],
    keywords: { shield: 1 },
    unlimitedBuffs: true,
    activated: [{ exhaust: true, effects: [{ type: "buff", to: "self" }] }],
  },
};
