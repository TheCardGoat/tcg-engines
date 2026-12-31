import type { CanonicalCardDefinition } from "../definition.ts";

/** Hand of Noxus */
export const card: CanonicalCardDefinition = {
  id: "ogn-253-298",
  printings: ["ogn-253-298", "ogn-302-298", "ogn-302-star-298"],
  behavior: {
    effects: [],
    activated: [
      {
        timing: "reaction",
        condition: "legion",
        exhaust: true,
        effects: [{ type: "add", energy: 1 }],
      },
    ],
  },
};
