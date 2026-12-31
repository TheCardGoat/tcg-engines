import type { CanonicalCardDefinition } from "../definition.ts";

/** Death from Below */
export const card: CanonicalCardDefinition = {
  id: "unl-186-219",
  printings: ["unl-186-219"],
  behavior: {
    targets: [{ kind: "unit", battlefield: true }],
    effects: [
      { type: "kill", to: { target: 0 }, remember: "victim", rememberSurvivors: true },
      {
        type: "ifRemembered",
        key: "victim",
        maxMight: 3,
        effects: [
          {
            type: "reflexive",
            ability: {
              optional: true,
              effects: [
                {
                  type: "playCard",
                  to: { selfIn: "trash", owned: true },
                  cost: { energy: 0, power: 1, domains: [] },
                },
              ],
            },
          },
        ],
      },
    ],
  },
};
