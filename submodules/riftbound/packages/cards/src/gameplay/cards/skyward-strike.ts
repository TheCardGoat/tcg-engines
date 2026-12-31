import type { CanonicalCardDefinition } from "../definition.ts";

/** Skyward Strike */
export const card: CanonicalCardDefinition = {
  id: "unl-038-219",
  printings: ["unl-038-219"],
  behavior: {
    keywords: { level: 1 },
    targets: [
      { kind: "unit", relation: "enemy" },
      { kind: "unit", relation: "enemy", activeIf: { minimumXp: 6 } },
    ],
    effects: [
      { type: "move", to: { target: 0 }, choice: 0 },
      { type: "if", condition: { minimumXp: 6 }, effects: [{ type: "stun", to: { target: 1 } }] },
    ],
  },
};
