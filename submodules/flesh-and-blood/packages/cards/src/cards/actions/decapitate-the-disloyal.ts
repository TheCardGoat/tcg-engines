import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/decapitate-the-disloyal.generated.ts";
import { FAB_CLASS_SUPERTYPES, FAB_TALENT_SUPERTYPES } from "@tcg/flesh-and-blood-types";
import { silverContract, banishDeckTop } from "../../authoring/contract-patterns.ts";
export const decapitateTheDisloyal = definePitchFamily(
  fabPitchFamilies["decapitate-the-disloyal"],
  {
    abilities: () => ({
      ...silverContract({
        task: "banish opponents' cards with no class or talent",
        completeOn: "banish",
        filter: {
          typeBox: { excludeSupertypes: [...FAB_CLASS_SUPERTYPES, ...FAB_TALENT_SUPERTYPES] },
        },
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
  red: decapitateTheDisloyalRed,
  yellow: decapitateTheDisloyalYellow,
  blue: decapitateTheDisloyalBlue,
} = decapitateTheDisloyal.cards;
