import type { CanonicalCardDefinition } from "../definition.ts";
import { spell, damage } from "../behaviors-helpers.ts";

/** Imperial Decree */
export const card: CanonicalCardDefinition = {
  id: "ogn-221-298",
  printings: ["ogn-221-298"],
  behavior: spell(
    [{ type: "delay", event: "damage", ability: { effects: [{ type: "kill", to: "subject" }] } }],
    [],
    "action",
  ),
};
