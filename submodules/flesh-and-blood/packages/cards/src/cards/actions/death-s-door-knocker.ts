import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/death-s-door-knocker.generated.ts";
import { battleworn, goAgain } from "../shared/keywords.ts";

export const deathSDoorKnocker = definePitchFamily(fabPitchFamilies["death-s-door-knocker"], {
  keywords: [battleworn],
  abilities: () => ({
    equip: { kind: "resolution", effect: { type: "equip", target: { selector: "self" } } },
    activate: {
      kind: "activated",
      abilityType: "action",
      cost: { class: "effect", type: "destroy-self" },
      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: 3,
        duration: "this-turn",
        target: { selector: "this-attack" },
        appliesTo: { next: {}, events: ["attack", "activate"], count: 1 },
      },
      layerKeywords: [goAgain],
    },
  }),
});
export const { blue: deathSDoorKnockerBlue } = deathSDoorKnocker.cards;
