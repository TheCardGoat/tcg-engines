import type { CanonicalCardDefinition } from "../definition.ts";

/** Exemplar of Demacia */
export const card: CanonicalCardDefinition = {
  id: "rad-155-167",
  printings: ["rad-155-167", "rad-176-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "gear", keyword: "deploy", battlefield: true },
        optional: true,
        exhaust: true,
        cost: { energy: 0, power: 1, domains: [] },
        targets: [{ kind: "unit", relation: "friendly", canMoveToEventLocation: true }],
        effects: [{ type: "moveToEventLocation", to: { target: 0 } }],
      },
    ],
  },
};
