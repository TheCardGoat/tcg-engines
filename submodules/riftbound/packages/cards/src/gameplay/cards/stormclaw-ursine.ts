import type { CanonicalCardDefinition } from "../definition.ts";
import { channel, trigger, keywords } from "../behaviors-helpers.ts";

/** Stormclaw Ursine */
export const card: CanonicalCardDefinition = {
  id: "ogn-137-298",
  printings: ["ogn-137-298"],
  behavior: {
    ...trigger("play", [{ type: "channel", amount: 1, exhausted: true }]),
    keywords: { tank: 1 },
  },
};
