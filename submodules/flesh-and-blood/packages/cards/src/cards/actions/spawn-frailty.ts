import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/spawn-frailty.generated.ts";

export const spawnFrailty = definePitchFamily(fabPitchFamilies["spawn-frailty"], {
  abilities: () => ({
    infectAssassin: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "hit",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "attack" },
          target: { kind: "hero", filter: { typeBox: { supertypes: ["Assassin"] } } },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "create-token",
          token: "frailty",
          controller: "attack-target",
          creator: "effect-controller",
        },
      },
    },
  }),
});
export const { red: spawnFrailtyRed } = spawnFrailty.cards;
