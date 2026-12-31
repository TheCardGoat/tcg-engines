import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/painful-choice.generated.ts";
import { stealth } from "../shared/keywords.ts";

export const painfulChoice = definePitchFamily(fabPitchFamilies["painful-choice"], {
  keywords: [stealth],
  abilities: () => ({
    choice: {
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
          type: "optional",
          effect: {
            type: "move-card",
            target: {
              selector: "object",
              declared: "at-resolution",
              player: "controller",
              zones: ["hand"],
              count: 1,
            },
            to: { zone: "deck", position: "bottom" },
          },
          then: {
            type: "unless",
            effect: {
              type: "modify-numeric",
              property: "power",
              op: "add",
              amount: 4,
              duration: "this-chain-link",
              target: { selector: "self" },
            },
            escape: {
              type: "banish",
              target: {
                selector: "object",
                declared: "at-resolution",
                chooser: "defending-hero",
                player: "defending-hero",
                zones: ["hand"],
                count: 1,
              },
            },
          },
        },
      },
    },
  }),
});
export const { red: painfulChoiceRed } = painfulChoice.cards;
