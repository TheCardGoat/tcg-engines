import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/instants/quiet-streets.generated.ts";

export const quietStreets = definePitchFamily(fabPitchFamilies["quiet-streets"], {
  abilities: () => ({
    shiftStats: {
      kind: "resolution",
      effect: {
        type: "sequence",
        steps: [
          {
            type: "choose-card",
            random: true,
            target: {
              selector: "object",
              declared: "at-resolution",
              player: "any",
              zones: ["combat-chain"],
              count: { type: "all" },
              filter: {
                typeBox: { excludeTypes: ["Equipment"] },
                or: [{ hasStatus: "attacking" }, { defending: true }],
              },
            },
            outputBinding: "chosen",
          },
          {
            type: "modify-numeric",
            property: "power",
            amount: 3,
            op: "subtract",
            duration: "this-chain-link",
            target: { selector: "binding", binding: "chosen" },
          },
          {
            type: "modify-numeric",
            property: "defense",
            amount: 3,
            op: "subtract",
            duration: "this-chain-link",
            target: { selector: "binding", binding: "chosen" },
          },
        ],
      },
    },
  }),
});
export const { yellow: quietStreetsYellow } = quietStreets.cards;
