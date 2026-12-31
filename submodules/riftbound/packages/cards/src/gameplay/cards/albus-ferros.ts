import type { CanonicalCardDefinition } from "../definition.ts";
import { channel, trigger } from "../behaviors-helpers.ts";

/** Albus Ferros */
export const card: CanonicalCardDefinition = {
  id: "ogn-230-298",
  printings: ["ogn-230-298"],
  behavior: trigger("play", [
    {
      type: "spendBuff",
      amount: "any",
      perBuff: true,
      effects: [{ type: "channel", amount: 1, exhausted: true }],
    },
  ]),
};
