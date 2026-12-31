import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/hamstring-shot.generated.ts";

const abilities = {
  triggeredHitModifyNumericCostUntilEndOfNextTurn: {
    kind: "static",
    staticKind: "triggered",
    trigger: {
      kind: "event",
      event: {
        name: "hit",
        actor: {
          kind: "any",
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
        type: "modify-numeric",
        property: "cost",
        op: "add",
        amount: 1,
        target: {
          selector: "attack-target",
        },
        duration: "until-end-of-their-next-turn",
        appliesTo: {
          next: { hasStatus: "another" },
          events: ["attack"],
          ordinal: 1,
        },
      },
    },
  },
} as const;

export const hamstringShot = definePitchFamily(fabPitchFamilies["hamstring-shot"], {
  abilities: () => ({ ...abilities }),
});

export const {
  red: hamstringShotRed,
  yellow: hamstringShotYellow,
  blue: hamstringShotBlue,
} = hamstringShot.cards;
