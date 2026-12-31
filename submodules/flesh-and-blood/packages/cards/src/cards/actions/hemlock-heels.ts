import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/hemlock-heels.generated.ts";
import { battleworn, goAgain, dominate } from "../shared/keywords.ts";

export const hemlockHeels = definePitchFamily(fabPitchFamilies["hemlock-heels"], {
  keywords: [battleworn],
  abilities: () => ({
    equip: { kind: "resolution", effect: { type: "equip", target: { selector: "self" } } },
    activate: {
      kind: "activated",
      abilityType: "action",
      cost: { class: "effect", type: "destroy-self" },
      effect: {
        type: "grant-property",
        property: { kind: "keyword", keyword: dominate },
        duration: "this-turn",
        target: {
          selector: "object",
          declared: "at-resolution",
          player: "controller",
          zones: ["combat-chain", "stack", "weapon"],
          count: { type: "all" },
          filter: {
            or: [{ typeBox: { subtypes: ["Attack"] } }, { typeBox: { types: ["Weapon"] } }],
          },
        },
      },
      layerKeywords: [goAgain],
    },
  }),
});
export const { blue: hemlockHeelsBlue } = hemlockHeels.cards;
