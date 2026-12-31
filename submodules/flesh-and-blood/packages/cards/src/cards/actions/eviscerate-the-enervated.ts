import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/eviscerate-the-enervated.generated.ts";
import { silverContract, banishDeckTop } from "../../authoring/contract-patterns.ts";
export const eviscerateTheEnervated = definePitchFamily(
  fabPitchFamilies["eviscerate-the-enervated"],
  {
    abilities: () => ({
      ...silverContract({
        task: "banish infected opponents' cards",
        completeOn: "banish",
        filter: { controllerControls: { typeBox: { subtypes: ["Disease"] } } },
      }),
      banishOnHit: {
        kind: "static",
        staticKind: "triggered",
        trigger: {
          kind: "event",
          event: {
            name: "hit",
            actor: { kind: "any" },
            observes: { kind: "source", selector: "attack" },
            target: { kind: "hero" },
          },
        },
        resolution: { kind: "effect", effect: banishDeckTop() },
      },
    }),
  },
);
export const {
  red: eviscerateTheEnervatedRed,
  yellow: eviscerateTheEnervatedYellow,
  blue: eviscerateTheEnervatedBlue,
} = eviscerateTheEnervated.cards;
