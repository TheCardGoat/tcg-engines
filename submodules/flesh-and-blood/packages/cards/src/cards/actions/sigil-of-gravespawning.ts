import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/sigil-of-gravespawning.generated.ts";
import { goAgain } from "../shared/keywords.ts";

const auraLeavingGraveyard = {
  actor: { kind: "any" },
  observes: {
    kind: "event-object",
    selector: "moved-object",
    relationship: { kind: "zone-owner", player: "ability-controller" },
    filter: { typeBox: { subtypes: ["Aura"] } },
  },
  from: ["graveyard"],
} as const;

export const sigilOfGravespawning = definePitchFamily(fabPitchFamilies["sigil-of-gravespawning"], {
  keywords: [goAgain],
  abilities: () => ({
    wheneverAuraLeavesGraveyardDealNumber1ArcaneDamageHero: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          kind: "any-of",
          patterns: [
            { name: "move-zone", ...auraLeavingGraveyard },
            { name: "banish", ...auraLeavingGraveyard },
          ],
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "deal-damage",
          damageType: "arcane",
          amount: 1,
          target: {
            selector: "any-hero",
          },
        },
      },
    },
    atBeginningActionPhaseDestroy: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "action-phase-start",
          actor: {
            kind: "player",
            player: "ability-controller",
          },
          observes: {
            kind: "none",
          },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "destroy",
          target: {
            selector: "self",
          },
        },
      },
    },
  }),
});

export const { blue: sigilOfGravespawningBlue } = sigilOfGravespawning.cards;
