import type { CanonicalCardDefinition } from "../definition.ts";

/** Curtain Call */
export const card: CanonicalCardDefinition = {
  id: "unl-182-219",
  printings: ["unl-182-219"],
  behavior: {
    effects: [],
    distinctModes: true,
    repeat: [
      { cost: { energy: 1, power: 0, domains: [] } },
      { cost: { energy: 0, power: 1, domains: [] } },
      { cost: { energy: 1, power: 1, domains: [] } },
    ],
    modes: [
      { label: "Draw 1", effects: [{ type: "draw", amount: 1 }] },
      {
        label: "Deal 2 at a battlefield",
        targets: [{ kind: "unit", battlefield: true }],
        effects: [{ type: "damage", to: { target: 0 }, amount: 2 }],
      },
      {
        label: "Deal 3 at a base",
        targets: [{ kind: "unit", base: true }],
        effects: [{ type: "damage", to: { target: 0 }, amount: 3 }],
      },
      {
        label: "Give -4 Might at a battlefield",
        targets: [{ kind: "unit", battlefield: true }],
        effects: [{ type: "modify", to: { target: 0 }, amount: -4 }],
      },
    ],
  },
};
