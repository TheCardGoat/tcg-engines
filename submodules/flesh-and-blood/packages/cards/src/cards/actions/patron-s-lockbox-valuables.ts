import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/patron-s-lockbox-valuables.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const patronSLockboxValuables = definePitchFamily(
  fabPitchFamilies["patron-s-lockbox-valuables"],
  {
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
            then: { type: "create-token", token: "silver", controller: "controller", count: 2 },
          },
        },
      },
    }),
  },
);
export const { blue: patronSLockboxValuablesBlue } = patronSLockboxValuables.cards;
