import type { CanonicalCardDefinition } from "../definition.ts";

/** Heart of Dark Ice */
export const card: CanonicalCardDefinition = {
  id: "sfd-052-221",
  printings: ["sfd-052-221"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        targets: [{ kind: "unit" }],
        effects: [{ type: "modify", to: { target: 0 }, amount: 3 }],
      },
    ],
  },
};
