import type { CanonicalCardDefinition } from "../definition.ts";

/** Battle Preparations */
export const card: CanonicalCardDefinition = {
  id: "rad-032-167",
  printings: ["rad-032-167"],
  behavior: {
    timing: "reaction",
    keywords: { showOff: 1 },
    showOff: [{ kind: "gear" }],
    targets: [
      { kind: "unit" },
      { kind: "rune", relation: "friendly", min: 0, max: 2, activeIf: { showedOff: 0 } },
    ],
    effects: [
      { type: "modify", amount: 2, to: { target: 0 } },
      { type: "ifShowedOff", instance: 0, effects: [{ type: "ready", to: { target: 1 } }] },
    ],
  },
};
