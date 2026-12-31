import type { CanonicalCardDefinition } from "../definition.ts";
import { channel, trigger } from "../behaviors-helpers.ts";

/** Startipped Peak */
export const card: CanonicalCardDefinition = {
  id: "ogn-288-298",
  printings: ["ogn-288-298"],
  behavior: trigger("hold", [
    {
      type: "choose",
      options: [
        {
          label: "Channel a rune exhausted",
          effects: [{ type: "channel", amount: 1, exhausted: true }],
        },
        { label: "Decline", effects: [] },
      ],
    },
  ]),
};
