import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";

import { fabPitchFamilies } from "../../generated/card-identities/actions/aether-flare.generated.ts";

export const aetherFlare = definePitchFamily(fabPitchFamilies["aether-flare"], {
  parameters: pitchMap({ red: { damage: 3 }, yellow: { damage: 2 }, blue: { damage: 1 } }),
  abilities: ({ damage }) => ({
    flare: {
      kind: "resolution",
      effect: {
        type: "sequence",
        steps: [
          {
            type: "deal-damage",
            damageType: "arcane",
            amount: damage,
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
              type: "replacement",
              replacementKind: "standard",
              replaces: { name: "damage", damageType: "arcane" },
              modification: {
                type: "modify-numeric",
                property: "count",
                op: "add",
                amount: { type: "reference", binding: "damage-dealt-this-way" },
                target: { selector: "self" },
                duration: "this-turn",
              },
              duration: "this-turn",
              appliesTo: { next: { hasStatus: "arcane-damage-effect" } },
            },
          },
        ],
      },
    },
  }),
});

export const {
  red: aetherFlareRed,
  yellow: aetherFlareYellow,
  blue: aetherFlareBlue,
} = aetherFlare.cards;
