import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/patron-s-lockbox-carriers.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const patronSLockboxCarriers = definePitchFamily(
  fabPitchFamilies["patron-s-lockbox-carriers"],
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
            then: {
              type: "choose-and-create-token",
              options: ["frailty", "inertia", "bloodrot-pox"],
              chooser: "controller",
              controller: "opponent",
            },
          },
        },
      },
    }),
  },
);
export const { blue: patronSLockboxCarriersBlue } = patronSLockboxCarriers.cards;
