import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Vicious Snapjaws */
export const card: CanonicalCardDefinition = {
  id: "unl-129-219",
  printings: ["unl-129-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        scope: "friendly",
        subject: { kind: "unit", other: true },
        effects: [xp()],
      },
    ],
  },
};
