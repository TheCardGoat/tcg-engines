import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/tailored-targeting.generated.ts";
import { silverContract, banishDeckTop } from "../../authoring/contract-patterns.ts";
export const tailoredTargeting = definePitchFamily(fabPitchFamilies["tailored-targeting"], {
  abilities: () => ({
    ...silverContract({
      task: "banish opponents’ cards with the chosen name",
      completeOn: "banish",
      filter: { hasStatus: "named-card" },
    }),
    nameAndWatch: {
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
            { type: "name-card", rememberOn: "source", suggestions: ["visible-cards"] },
            {
              type: "delayed-trigger",
              trigger: {
                kind: "event",
                event: {
                  name: "hit",
                  actor: { kind: "player", player: "ability-controller" },
                  observes: { kind: "none" },
                  target: { kind: "hero" },
                },
              },
              policy: { kind: "windowed", duration: "this-chain-link", matching: "every" },
              resolution: {
                kind: "effect",
                effect: {
                  type: "repeat",
                  effect: banishDeckTop(),
                  until: {
                    type: "not",
                    condition: {
                      type: "binding-matches",
                      binding: "banished",
                      filter: { hasStatus: "named-card" },
                    },
                  },
                },
              },
            },
          ],
        },
      },
    },
  }),
});
export const { red: tailoredTargetingRed } = tailoredTargeting.cards;
