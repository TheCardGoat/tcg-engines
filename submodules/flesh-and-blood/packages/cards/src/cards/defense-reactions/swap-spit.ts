import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/defense-reactions/swap-spit.generated.ts";

export const swapSpit = definePitchFamily(fabPitchFamilies["swap-spit"], {
  abilities: () => ({
    tradeDiseases: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "defend",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "defender" },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "sequence",
          steps: [
            {
              type: "choose-card",
              random: true,
              target: {
                selector: "object",
                declared: "at-resolution",
                player: "controller",
                zones: ["permanent"],
                count: { type: "all" },
                filter: { typeBox: { metatypes: ["Token"], subtypes: ["Disease"] } },
              },
              outputBinding: "mine",
            },
            {
              type: "choose-card",
              random: true,
              target: {
                selector: "object",
                declared: "at-resolution",
                player: "opponent",
                zones: ["permanent"],
                count: { type: "all" },
                filter: { typeBox: { metatypes: ["Token"], subtypes: ["Disease"] } },
              },
              outputBinding: "theirs",
            },
            {
              type: "give",
              controller: "opponent",
              target: { selector: "binding", binding: "mine" },
            },
            {
              type: "give",
              controller: "controller",
              target: { selector: "binding", binding: "theirs" },
            },
          ],
        },
      },
    },
  }),
});
export const { red: swapSpitRed, yellow: swapSpitYellow, blue: swapSpitBlue } = swapSpit.cards;
