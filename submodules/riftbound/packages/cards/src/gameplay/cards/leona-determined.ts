import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, trigger, keywords } from "../behaviors-helpers.ts";

/** Leona, Determined */
export const card: CanonicalCardDefinition = {
  id: "ogn-238-298",
  printings: ["ogn-238-298", "ogn-238a-298", "ven-184-166"],
  behavior: {
    ...trigger(
      "attack",
      [{ type: "stun", to: target }],
      [{ ...unit, relation: "enemy", here: true }],
    ),
    keywords: { shield: 1 },
  },
};
