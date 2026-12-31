import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/spawn-bloodrot.generated.ts";

export const spawnBloodrot = definePitchFamily(fabPitchFamilies["spawn-bloodrot"], {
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
          token: "bloodrot-pox",
          controller: "attack-target",
          creator: "effect-controller",
        },
      },
    },
  }),
});
export const { red: spawnBloodrotRed } = spawnBloodrot.cards;
