import { definePitchFamily } from "../../authoring/pitch-family.ts";

import { fabPitchFamilies } from "../../generated/card-identities/actions/aether-wildfire.generated.ts";

export const aetherWildfire = definePitchFamily(fabPitchFamilies["aether-wildfire"], {
  abilities: () => ({
    wildfire: {
      kind: "resolution",
      effect: {
        type: "sequence",
        steps: [
          {
            type: "deal-damage",
            damageType: "arcane",
            amount: 4,
            target: { selector: "opponent" },
          },
          {
            type: "conditional",
            condition: {
              type: "binding-numeric",
              binding: "damage-dealt-this-way",
              comparison: { op: "gt", value: 0 },
            },
            then: {
              type: "conditional",
              condition: { type: "turn-player", who: "opponent" },
              then: {
                type: "replacement",
                replacementKind: "standard",
                replaces: {
                  name: "damage",
                  damageType: "arcane",
                  occurrences: "every",
                  sourceController: "any",
                  filter: { typeBox: { types: ["Action"] } },
                },
                modification: {
                  type: "modify-numeric",
                  property: "count",
                  op: "add",
                  amount: { type: "reference", binding: "damage-dealt-this-way" },
                  target: { selector: "self" },
                  duration: "this-turn",
                },
                duration: "this-turn",
              },
            },
          },
        ],
      },
    },
  }),
});
export const { red: aetherWildfireRed } = aetherWildfire.cards;
