import type { CanonicalCardDefinition } from "../definition.ts";

/** Forbidden Technique */
export const card: CanonicalCardDefinition = {
  id: "rad-010-167",
  printings: ["rad-010-167"],
  // Radiance errata: "Then banish this" is a delayed replacement (Core 391.3.a).
  behavior: {
    targets: [{ kind: "unit" }],
    effects: [{ type: "ready", to: { target: 0 } }],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        activeZone: "trash",
        subject: { card: true, minEnergy: 7 },
        optional: true,
        effects: [
          {
            type: "playCard",
            to: { selfIn: "trash" },
            cost: { energy: 1, power: 2, domains: ["fury"] },
            banishAfter: true,
          },
        ],
      },
    ],
  },
};
