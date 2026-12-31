import type { CanonicalCardDefinition } from "../definition.ts";

/** Darius, Executioner */
export const card: CanonicalCardDefinition = {
  id: "ogn-243-298",
  printings: ["ogn-243-298", "ogn-243a-298", "sfd-236-221", "sfd-236-star-221"],
  behavior: {
    effects: [],
    passive: "friendlyHereMight",
    triggers: [{ event: "play", condition: "legion", effects: [{ type: "ready", to: "self" }] }],
  },
};
