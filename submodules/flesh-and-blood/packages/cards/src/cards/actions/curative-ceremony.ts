import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/curative-ceremony.generated.ts";
import { goAgain, veil } from "../shared/keywords.ts";
import { semanticModalAbility } from "../../authoring/card.ts";

export const curativeCeremony = definePitchFamily(fabPitchFamilies["curative-ceremony"], {
  abilities: () => ({
    cure: semanticModalAbility({
      kind: "modal",
      modal: { choose: { type: "count", what: "destroyed-this-way" } },
      modes: {
        power: {
          kind: "resolution",
          effect: {
            type: "modify-numeric",
            property: "power",
            amount: 2,
            op: "add",
            duration: "this-chain-link",
            target: { selector: "self" },
          },
        },
        speed: {
          kind: "resolution",
          effect: {
            type: "grant-property",
            property: { kind: "keyword", keyword: goAgain },
            duration: "this-chain-link",
            target: { selector: "self" },
          },
        },
        veil: {
          kind: "resolution",
          effect: {
            type: "grant-property",
            property: { kind: "keyword", keyword: veil },
            duration: "this-chain-link",
            target: { selector: "self" },
          },
        },
      },
      additionalCost: {
        class: "effect",
        type: "destroy",
        filter: { typeBox: { subtypes: ["Disease"] } },
        count: 1,
        eachHeroIfAble: true,
      },
    }),
  }),
});
export const { red: curativeCeremonyRed } = curativeCeremony.cards;
