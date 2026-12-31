import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/virulent-cascade.generated.ts";
import { stealth, goAgain } from "../shared/keywords.ts";
import { infected } from "../../authoring/disease-patterns.ts";

export const virulentCascade = definePitchFamily(fabPitchFamilies["virulent-cascade"], {
  keywords: [stealth],
  abilities: () => ({
    randomDisease: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "attack",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "attack" },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "choose-and-create-token",
          random: true,
          options: ["exertion", "inertia", "bloodrot-pox"],
          chooser: "controller",
          controller: "controller",
          creator: "effect-controller",
        },
      },
    },
    infectedPower: {
      kind: "static",
      staticKind: "while",
      condition: { type: "and", conditions: [infected("controller"), infected("defending-hero")] },
      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: 1,
        duration: "permanent",
        target: { selector: "self" },
      },
    },
    infectedGoAgain: {
      kind: "static",
      staticKind: "while",
      condition: { type: "and", conditions: [infected("controller"), infected("defending-hero")] },
      effect: {
        type: "grant-property",
        property: { kind: "keyword", keyword: goAgain },
        duration: "permanent",
        target: { selector: "self" },
      },
    },
  }),
});
export const {
  red: virulentCascadeRed,
  yellow: virulentCascadeYellow,
  blue: virulentCascadeBlue,
} = virulentCascade.cards;
