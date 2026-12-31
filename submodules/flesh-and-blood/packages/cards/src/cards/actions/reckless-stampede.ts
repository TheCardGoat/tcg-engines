import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/reckless-stampede.generated.ts";

export const recklessStampede = definePitchFamily(fabPitchFamilies["reckless-stampede"], {
  abilities: () => ({
    clashForEachDefender: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "defend",
          grouping: "individual",
          actor: {
            kind: "any",
          },
          observes: { kind: "source", selector: "defended-attack" },
          target: {
            kind: "any",
          },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "sequence",
          steps: [
            {
              type: "clash",
              with: {
                selector: "defending-hero",
              },
              prize: {
                type: "deal-damage",
                damageType: "generic",
                amount: 1,
                target: { selector: "opponent" },
              },
            },
            {
              type: "optional",
              effect: {
                type: "move-card",
                target: { selector: "binding", binding: "revealed-clash-controller" },
                to: { zone: "deck", position: "bottom" },
              },
            },
            {
              type: "optional",
              chooser: "opponent",
              effect: {
                type: "move-card",
                target: { selector: "binding", binding: "revealed-clash-opponent" },
                to: { zone: "deck", position: "bottom" },
              },
            },
          ],
        },
      },
      label: {
        name: "clash",
      },
    },
  }),
});

export const { red: recklessStampedeRed } = recklessStampede.cards;
