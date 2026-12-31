import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, channel, trigger, keywords } from "../behaviors-helpers.ts";

/** Qiyana, Victorious */
export const card: CanonicalCardDefinition = {
  id: "ogn-155-298",
  printings: ["ogn-155-298"],
  behavior: {
    ...trigger("conquer", [
      {
        type: "choose",
        options: [
          { label: "Draw a card", effects: [draw()] },
          {
            label: "Channel a rune exhausted",
            effects: [{ type: "channel", amount: 1, exhausted: true }],
          },
        ],
      },
    ]),
    keywords: { deflect: 1 },
  },
};
