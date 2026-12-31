import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/instants/change-of-mind.generated.ts";
import { specialization } from "../shared/keywords.ts";

export const changeOfMind = definePitchFamily(fabPitchFamilies["change-of-mind"], {
  keywords: [specialization("Min")],
  abilities: () => ({
    changeMind: {
      kind: "resolution",
      effect: {
        type: "sequence",
        steps: [
          { type: "transform", target: { selector: "controller" }, into: "traverse" },
          {
            type: "conditional",
            condition: {
              type: "compare-amount",
              amount: { type: "reference", binding: "traversedToFront", missing: "zero" },
              comparison: { op: "gte", value: 1 },
            },
            then: { type: "gain-resources", amount: 2 },
          },
          {
            type: "conditional",
            condition: {
              type: "compare-amount",
              amount: { type: "reference", binding: "traversedToBack", missing: "zero" },
              comparison: { op: "gte", value: 1 },
            },
            then: {
              type: "modify-numeric",
              property: "power",
              op: "add",
              amount: 2,
              duration: "this-turn",
              target: { selector: "this-attack" },
              appliesTo: { next: {}, events: ["attack", "activate"], count: 1 },
            },
          },
        ],
      },
    },
  }),
});
export const { blue: changeOfMindBlue } = changeOfMind.cards;
