import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/patron-s-lockbox-serums.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const patronSLockboxSerums = definePitchFamily(fabPitchFamilies["patron-s-lockbox-serums"], {
  keywords: [goAgain],
  abilities: () => ({
    openLockbox: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "complete-contract",
          actor: { kind: "player", player: "ability-controller" },
          observes: { kind: "none" },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "if-you-do",
          effect: { type: "destroy", target: { selector: "self" } },
          then: { type: "gain-action-points", amount: 1 },
        },
      },
    },
  }),
});
export const { blue: patronSLockboxSerumsBlue } = patronSLockboxSerums.cards;
