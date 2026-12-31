import type { CanonicalCardDefinition } from "../definition.ts";

/** Back-Alley Bar */
export const card: CanonicalCardDefinition = {
  id: "ogn-277-298",
  printings: ["ogn-277-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        moveFromHere: true,
        effects: [{ type: "modify", amount: 1, to: "subject" }],
      },
    ],
  },
};
