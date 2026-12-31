import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/incubator-implanter.generated.ts";

export const incubatorImplanter = definePitchFamily(fabPitchFamilies["incubator-implanter"], {
  abilities: () => ({
    incubate: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event-and-state",
        event: {
          name: "attack",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "attack" },
          target: { kind: "hero" },
        },
        state: {
          type: "control-object",
          player: "opponent",
          filter: { name: "Bloodrot Pox", typeBox: { subtypes: ["Disease"] } },
          zones: ["permanent"],
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "grant-property",
          property: {
            kind: "ability",
            ability: {
              kind: "static",
              id: "onHit",
              text: "",
              staticKind: "triggered",
              trigger: {
                kind: "event",
                event: {
                  name: "hit",
                  actor: { kind: "any" },
                  observes: { kind: "source", selector: "attack" },
                  target: { kind: "hero" },
                },
              },
              resolution: {
                kind: "effect",
                effect: {
                  type: "delayed-trigger",
                  trigger: {
                    kind: "event",
                    event: {
                      name: "end-phase",
                      actor: { kind: "player", player: "opponent" },
                      observes: { kind: "none" },
                    },
                  },
                  policy: { kind: "windowed", duration: "rest-of-game", matching: "every" },
                  resolution: {
                    kind: "effect",
                    effect: {
                      type: "create-token",
                      token: "bloodrot-pox",
                      controller: "opponent",
                      creator: "effect-controller",
                    },
                  },
                },
              },
            },
          },
          duration: "this-chain-link",
          target: { selector: "self" },
        },
      },
    },
  }),
});
export const { red: incubatorImplanterRed } = incubatorImplanter.cards;
