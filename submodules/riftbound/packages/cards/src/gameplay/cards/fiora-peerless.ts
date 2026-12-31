import type { CanonicalCardDefinition } from "../definition.ts";

/** Fiora, Peerless */
export const card: CanonicalCardDefinition = {
  id: "sfd-110-221",
  printings: ["sfd-110-221", "sfd-110a-221"],
  behavior: {
    effects: [],
    triggers: (["attack", "defend"] as const).map((event) => ({
      event,
      condition: "oneOnOne",
      effects: [{ type: "modify", amount: { might: "self" }, to: "self", duration: "combat" }],
    })),
  },
};
