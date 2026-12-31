import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/max-tension-shot.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const maxTensionShot = definePitchFamily(fabPitchFamilies["max-tension-shot"], {
  abilities: () => ({
    checkTop: {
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
          type: "sequence",
          steps: [
            {
              type: "reveal",
              target: {
                selector: "object",
                declared: "at-resolution",
                player: "controller",
                zones: ["deck"],
                position: "top",
                count: 1,
              },
              outputBinding: "it",
            },
            {
              type: "conditional",
              condition: { type: "binding-matches", binding: "it", filter: { color: ["red"] } },
              then: {
                type: "grant-property",
                property: { kind: "keyword", keyword: goAgain },
                duration: "this-chain-link",
                target: { selector: "self" },
              },
            },
          ],
        },
      },
    },
  }),
});
export const { red: maxTensionShotRed } = maxTensionShot.cards;
