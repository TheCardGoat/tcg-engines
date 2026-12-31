import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/codex-of-exertion.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const codexOfExertion = definePitchFamily(fabPitchFamilies["codex-of-exertion"], {
  keywords: [goAgain],
  abilities: () => ({
    reload: {
      kind: "resolution",
      effect: {
        type: "sequence",
        steps: [
          {
            type: "for-each",
            target: { selector: "each-hero" },
            effect: {
              type: "if-you-do",
              effect: {
                type: "move-card",
                target: {
                  selector: "object",
                  declared: "at-resolution",
                  player: "iteration-subject",
                  zones: ["arsenal"],
                  count: 1,
                },
                to: { zone: "hand" },
              },
              then: { type: "draw", player: "iteration-subject", count: 1 },
            },
          },
          {
            type: "create-token",
            token: "ponder",
            controller: "controller",
            creator: "effect-controller",
          },
          {
            type: "create-token",
            token: "exertion",
            controller: "opponent",
            creator: "effect-controller",
          },
        ],
      },
    },
  }),
});
export const { yellow: codexOfExertionYellow } = codexOfExertion.cards;
