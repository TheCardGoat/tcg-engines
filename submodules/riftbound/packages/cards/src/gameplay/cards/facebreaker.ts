import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, battlefield, target, spell, keywords } from "../behaviors-helpers.ts";

/** Facebreaker */
export const card: CanonicalCardDefinition = {
  id: "ogn-220-298",
  printings: ["ogn-220-298"],
  behavior: {
    ...spell(
      [
        { type: "stun", to: target },
        { type: "stun", to: { target: 1 } },
      ],
      [
        { ...battlefield, relation: "friendly" },
        { ...battlefield, relation: "enemy" },
      ],
      "action",
    ),
    keywords: { hidden: 1 },
    targetGroups: [{ targets: [0, 1], sameLocation: true }],
  },
};
