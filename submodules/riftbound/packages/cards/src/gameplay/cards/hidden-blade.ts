import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, target, spell } from "../behaviors-helpers.ts";

/** Hidden Blade */
export const card: CanonicalCardDefinition = {
  id: "ogn-213-298",
  printings: ["ogn-213-298"],
  behavior: {
    ...spell(
      [
        { type: "kill", to: target, remember: "victim", rememberSurvivors: true },
        { type: "draw", amount: 2, player: { remembered: "victim", who: "controller" } },
      ],
      [battlefield],
      "action",
    ),
    keywords: { hidden: 1 },
  },
};
