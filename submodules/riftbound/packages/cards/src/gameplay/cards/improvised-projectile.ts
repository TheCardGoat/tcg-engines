import type { CanonicalCardDefinition } from "../definition.ts";

/** Improvised Projectile */
export const card: CanonicalCardDefinition = {
  id: "rad-056-167",
  printings: ["rad-056-167"],
  behavior: {
    timing: "action",
    targets: [
      { kind: "gear", relation: "friendly" },
      { kind: "unit", battlefield: true },
    ],
    effects: [
      { type: "remember", from: { target: 0 }, key: "projectile" },
      { type: "damage", to: { target: 1 }, amount: { remembered: "projectile", stat: "energy" } },
    ],
  },
};
