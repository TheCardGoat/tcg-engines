import type { CanonicalCardDefinition } from "../definition.ts";

/** Lucian, Merciless */
export const card: CanonicalCardDefinition = {
  id: "sfd-113-221",
  printings: ["sfd-113-221", "sfd-113a-221"],
  behavior: {
    effects: [],
    keywords: { weaponmaster: 1 },
    triggers: [{ event: "conquer", oncePerTurn: true, effects: [{ type: "ready", to: "self" }] }],
  },
};
