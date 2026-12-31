import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/instants/emergency-services.generated.ts";

export const emergencyServices = definePitchFamily(fabPitchFamilies["emergency-services"], {
  abilities: () => ({
    cure: {
      kind: "resolution",
      effect: {
        type: "sequence",
        steps: [
          {
            type: "destroy",
            target: {
              selector: "object",
              declared: "at-resolution",
              player: "opponent",
              zones: ["permanent"],
              count: { type: "any-number" },
              filter: { typeBox: { subtypes: ["Disease"] }, differentNames: true },
            },
          },
          {
            type: "create-token",
            token: "silver",
            controller: "controller",
            count: { type: "double", operands: [{ type: "count", what: "destroyed-this-way" }] },
          },
        ],
      },
    },
  }),
});
export const { blue: emergencyServicesBlue } = emergencyServices.cards;
