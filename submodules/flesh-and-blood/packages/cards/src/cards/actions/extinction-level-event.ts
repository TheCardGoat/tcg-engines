import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/extinction-level-event.generated.ts";

export const extinctionLevelEvent = definePitchFamily(fabPitchFamilies["extinction-level-event"], {
  abilities: () => ({
    nameDisease: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "enter-arena",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "moved-object" },
        },
      },
      resolution: {
        kind: "effect",
        effect: { type: "name-card", restriction: "disease-token", rememberOn: "source" },
      },
    },
    suppressChosenDisease: {
      kind: "static",
      staticKind: "continuous",
      effect: {
        type: "remove-property",
        property: { kind: "abilities", preventGains: true },
        duration: "while-in-arena",
        target: {
          selector: "object",
          declared: "at-resolution",
          player: "any",
          zones: ["permanent"],
          count: { type: "all" },
          filter: { namedBySource: true, typeBox: { metatypes: ["Token"], subtypes: ["Disease"] } },
        },
      },
    },
    checkDiseaseCount: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event-and-state",
        event: {
          name: "start-phase",
          actor: { kind: "player", player: "ability-controller" },
          observes: { kind: "none" },
        },
        state: {
          type: "compare-amount",
          amount: {
            type: "count",
            what: "cards-in-zone",
            player: "any",
            zone: "permanent",
            filter: { typeBox: { metatypes: ["Token"], subtypes: ["Disease"] } },
          },
          comparison: { op: "gte", value: 33 },
        },
      },
      resolution: { kind: "effect", effect: { type: "lose-game", player: "opponent" } },
    },
  }),
});
export const { red: extinctionLevelEventRed } = extinctionLevelEvent.cards;
