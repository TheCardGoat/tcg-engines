import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/attack-reactions/easy-prey.generated.ts";
import { infected } from "../../authoring/disease-patterns.ts";
import { pitchMap } from "../../authoring/pitch-family.ts";
export const easyPrey = definePitchFamily(fabPitchFamilies["easy-prey"], {
  parameters: pitchMap({ red: 3, yellow: 2, blue: 1 }),
  abilities: (amount) => ({
    pressure: {
      type: "grant-property",
      duration: "this-chain-link",
      property: {
        kind: "ability",
        ability: {
          id: "prey",
          text: "",
          kind: "static",
          staticKind: "while",
          condition: infected("defending-hero"),
          effect: {
            type: "modify-numeric",
            property: "power",
            op: "add",
            amount,
            target: { selector: "self" },
            duration: "permanent",
          },
        },
      },
      target: {
        selector: "object",
        declared: "on-stack",
        zones: ["combat-chain"],
        filter: { typeBox: { supertypes: ["Assassin"] }, hasStatus: "attacking" },
        count: 1,
      },
    },
  }),
});
export const { red: easyPreyRed, yellow: easyPreyYellow, blue: easyPreyBlue } = easyPrey.cards;
