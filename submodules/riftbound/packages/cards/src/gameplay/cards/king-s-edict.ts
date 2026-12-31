import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, spell } from "../behaviors-helpers.ts";

/** King's Edict */
export const card: CanonicalCardDefinition = {
  id: "ogn-237-298",
  printings: ["ogn-237-298"],
  behavior: spell([
    { type: "selectCards", key: "edict", player: "opponent", from: { board: friendly }, max: 1 },
    { type: "kill", to: { selected: "edict" } },
  ]),
};
