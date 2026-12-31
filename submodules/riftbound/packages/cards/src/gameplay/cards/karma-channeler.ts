import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, keywords } from "../behaviors-helpers.ts";

/** Karma, Channeler */
export const card: CanonicalCardDefinition = {
  id: "ogn-235-298",
  printings: ["ogn-235-298", "sfd-237-221", "sfd-237-star-221"],
  behavior: {
    effects: [],
    keywords: { vision: 1 },
    triggers: [
      {
        event: "recycle",
        scope: "friendly",
        oncePerEvent: true,
        subject: { card: true, owner: "self" },
        targets: [friendly],
        effects: [{ type: "buff", to: target }],
      },
    ],
  },
};
