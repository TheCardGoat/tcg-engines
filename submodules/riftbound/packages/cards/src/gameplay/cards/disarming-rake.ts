import type { CanonicalCardDefinition } from "../definition.ts";

/** Disarming Rake */
export const card: CanonicalCardDefinition = {
  id: "sfd-032-221",
  printings: ["sfd-032-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        optional: true,
        targets: [{ kind: "gear" }],
        effects: [{ type: "kill", to: { target: 0 } }],
      },
    ],
  },
};
