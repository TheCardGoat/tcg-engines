import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/instants/adaptive-cadaver.generated.ts";
import { modular } from "../shared/keywords.ts";

export const adaptiveCadaver = definePitchFamily(fabPitchFamilies["adaptive-cadaver"], {
  keywords: [modular],
  abilities: () => ({
    equip: {
      kind: "resolution",
      effect: {
        type: "choice",
        options: [
          { type: "equip", target: { selector: "self" }, zone: "equipment-head" },
          { type: "equip", target: { selector: "self" }, zone: "equipment-chest" },
          { type: "equip", target: { selector: "self" }, zone: "equipment-arms" },
          { type: "equip", target: { selector: "self" }, zone: "equipment-legs" },
        ],
      },
    },
    activate: {
      kind: "activated",
      abilityType: "instant",
      cost: { class: "effect", type: "destroy-self" },
      effect: {
        type: "prevention",
        preventionKind: "fixed",
        amount: 3,
        shielded: { selector: "controller" },
        duration: "this-turn",
      },
    },
  }),
});
export const { blue: adaptiveCadaverBlue } = adaptiveCadaver.cards;
