import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/sick-intent.generated.ts";
import { silverContract } from "../../authoring/contract-patterns.ts";
export const sickIntent = definePitchFamily(fabPitchFamilies["sick-intent"], {
  abilities: () => ({
    ...silverContract({
      task: "create disease tokens under opponents' control",
      completeOn: "create",
      filter: { typeBox: { metatypes: ["Token"], subtypes: ["Disease"] } },
    }),
    infect: {
      kind: "static",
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
          type: "choose-and-create-token",
          options: ["frailty", "inertia", "bloodrot-pox"],
          chooser: "controller",
          controller: "attack-target",
        },
      },
    },
  }),
});
export const { red: sickIntentRed } = sickIntent.cards;
