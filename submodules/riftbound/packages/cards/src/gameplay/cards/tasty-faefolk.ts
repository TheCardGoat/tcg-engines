import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, channel, deathknell, keywords } from "../behaviors-helpers.ts";

/** Tasty Faefolk */
export const card: CanonicalCardDefinition = {
  id: "ogn-075-298",
  printings: ["ogn-075-298"],
  behavior: {
    ...deathknell([{ type: "channel", amount: 2, exhausted: true }, draw()]),
    keywords: { accelerate: 1 },
  },
};
