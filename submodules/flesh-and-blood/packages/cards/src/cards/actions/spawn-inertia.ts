import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/spawn-inertia.generated.ts";

export const spawnInertia = definePitchFamily(fabPitchFamilies["spawn-inertia"], {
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
          token: "inertia",
          controller: "attack-target",
          creator: "effect-controller",
        },
      },
    },
  }),
});
export const { red: spawnInertiaRed } = spawnInertia.cards;
