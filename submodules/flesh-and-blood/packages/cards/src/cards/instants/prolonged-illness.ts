import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/instants/prolonged-illness.generated.ts";

export const prolongedIllness = definePitchFamily(fabPitchFamilies["prolonged-illness"], {
  abilities: () => ({
    persist: {
      kind: "resolution",
      effect: {
        type: "delayed-trigger",
        trigger: {
          kind: "event",
          event: {
            name: "destroy",
            actor: { kind: "any" },
            firstTokenOfNameThisTurn: true,
            observes: {
              kind: "event-object",
              selector: "moved-object",
              relationship: { kind: "any" },
              filter: { typeBox: { metatypes: ["Token"], subtypes: ["Disease"] } },
              bindAs: "lost-disease",
            },
          },
        },
        policy: { kind: "windowed", duration: "this-turn", matching: "every" },
        resolution: {
          kind: "effect",
          effect: {
            type: "create-token",
            copySource: { selector: "binding", binding: "lost-disease" },
            creator: "effect-controller",
            controller: { binding: "destroyed-controller" },
          },
        },
      },
    },
  }),
});
export const { blue: prolongedIllnessBlue } = prolongedIllness.cards;
