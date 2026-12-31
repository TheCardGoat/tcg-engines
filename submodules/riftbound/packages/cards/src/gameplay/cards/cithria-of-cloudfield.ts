import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly } from "../behaviors-helpers.ts";

/** Cithria of Cloudfield */
export const card: CanonicalCardDefinition = {
  id: "ogn-139-298",
  printings: ["ogn-139-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "unit", other: true },
        effects: [{ type: "buff", to: "self" }],
      },
    ],
  },
};
