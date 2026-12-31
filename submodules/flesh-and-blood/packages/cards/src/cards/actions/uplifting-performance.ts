import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/uplifting-performance.generated.ts";

export const upliftingPerformance = definePitchFamily(fabPitchFamilies["uplifting-performance"], {
  abilities: () => ({
    controlConfidenceToughnessTokenGetsNumber1Power: {
      kind: "static",
      staticKind: "continuous",
      condition: {
        type: "control-object",
        zones: ["permanent"],
        filter: {
          or: [{ name: "Confidence" }, { name: "Toughness" }],
          typeBox: {
            metatypes: ["Token"],
          },
        },
      },
      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: 1,
        target: {
          selector: "self",
        },
        duration: "permanent",
      },
    },
    whenHitsHeroCreateConfidenceToughnessToken: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "hit",
          actor: {
            kind: "player",
            player: "ability-controller",
          },
          observes: {
            kind: "source",
            selector: "attack",
          },
          target: {
            kind: "hero",
          },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "sequence",
          steps: [
            { type: "create-token", token: "confidence", controller: "controller" },
            { type: "create-token", token: "toughness", controller: "controller" },
          ],
        },
      },
    },
  }),
});

export const { blue: upliftingPerformanceBlue } = upliftingPerformance.cards;
