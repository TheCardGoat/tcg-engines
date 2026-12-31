import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly, target } from "../behaviors-helpers.ts";

/** Pack of Wonders */
export const card: CanonicalCardDefinition = {
  id: "ogn-181-298",
  printings: ["ogn-181-298"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        targets: [
          {
            relation: "friendly",
            other: true,
            zone: ["board", "hidden"],
            oneOf: [{ kind: "unit" }, { kind: "gear" }, { kind: "card", zone: "hidden" }],
          },
        ],
        effects: [{ type: "return", to: target }],
      },
    ],
  },
};
